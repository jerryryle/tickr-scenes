# What the board can draw

A board holds a 30 fps frame when a frame's CPU work and GPU work together stay under about 27 ms.
The two add up: every frame waits for the GPU to finish before it is shipped, so the CPU and the GPU
take turns instead of working side by side. Inside that budget, the biggest levers are draw calls,
the number of objects in the scene graph and the first draws of new programs, followed by triangle
count. Materials, lights, antialiasing and overdraw matter far less. The exceptions are shadows,
long shaders, minified textures without mipmaps and supersampling, which each cost several
milliseconds.

The numbers were measured on baton-tickr-03 on 2026-12-11 with the tools in `scripts/boardbench/`,
whose README says how to run them again. The board's agent and recovery monitor were stopped for
the runs. Section "Guidelines" turns the numbers into budgets. Section "What each construct costs"
holds the raw WebGL2 measurements, and section "What three.js features cost" the measurements made
through three.js.

## The board

| Part | What it is |
| --- | --- |
| Computer | Raspberry Pi 5 Model B, four Cortex-A76 cores at 2.4 GHz, 16 GB |
| GPU | VideoCore VII (V3D 7.1) at 1150 MHz, a tile-based GPU |
| Driver | Mesa 26.2.8 (the capability table was measured on 26.2.2), ANGLE on OpenGL ES 3.1 |
| WebGL | oxgl, a WebGL2 binding for Node, partly written in JS (`context.js`) |
| Harness | the release's `harness.ts`, at most 60 frames a second, 384x128 |
| Limits | `MAX_SAMPLES` 4, `MAX_TEXTURE_SIZE` 4096 |
| Extensions of note | `WEBGL_multi_draw`, ETC2, ASTC and S3TC textures, `EXT_color_buffer_float` (asked for before a float target is complete), no `KHR_parallel_shader_compile` |

The scene's frame reaches the LED wall through `drawImage(gl.canvas)`, which reads the drawing
buffer back with `readPixels`. `readPixels` waits for the GPU to finish, so a frame's GPU time is
spent on the main thread as a wait. A pipelined frame was tried that reads the previous frame back
first and then draws and flushes the new one. It is faster only for frames that already fit at 60
fps (12.3 ms down to 6.4 ms). For frames of 24–28 ms it saved at most 2 ms, because the driver
waits for the previous frame before drawing into the same target again.

The board ran hot. It was at 84 °C and throttling when the tests started, with the agent playing a
scene. During the tests it held 75–82 °C, and its throttle flags read `0xe0000`, which means the
soft temperature limit and throttling had occurred since boot but were not active. The CPU ran at
2.4 GHz for 97% of the seconds sampled, and the GPU stayed at 1150 MHz. A board in a warmer
enclosure may throttle while it plays, and every number here would then be slower.

## Guidelines

### 1. Budget a 30 fps frame as 33 ms

| Part of a frame | Cost |
| --- | --- |
| The harness ships the frame (`getImageData`, socket) | about 3 ms |
| A 3D pipeline when nothing is drawn (clear, multisample resolve, pass, readback into the 2D canvas) | 2.6 ms |
| The scene's own JS (simulation, three.js traversal) | the rest, shared with the next two rows |
| Draw calls on the CPU (three.js and the oxgl binding) | about 20 µs a draw call |
| The GPU's own work | guidelines 3 and 6 |

That leaves about 27 ms for the scene's JS, its draw calls and the GPU together. The frame-to-frame
ceiling is 60 fps, because the harness never renders faster than its timer. A 60 fps frame has
about 11 ms for the scene's work once the fixed costs are paid, which only a small scene fits.

### 2. Keep draw calls under about 250 a frame

A draw call through three.js costs about 20 µs of main-thread time on the board, or about 27 µs
when it switches program. 250 draws are about 5–7 ms, and 1,000 draws hold a frame to 31 fps on
their own. About 40% of a draw's cost is three.js's own JS, and the rest is the WebGL calls it
makes through oxgl and the driver. The same lit boxes cost 14.8 µs each through three.js and 5.1 µs
each drawn with WebGL calls made directly (section "three.js against direct WebGL"). A CPU profile
of three.js drawing 1,000 boxes splits the 14.8 µs into these parts.

1. The draw call itself takes about 4 µs, almost all of it in the driver.
2. three.js uploads two matrices per object (`modelViewMatrix` and `normalMatrix`), at about 2 µs
   each between draws. The same call costs 0.1 µs in a loop with no draws between.
3. three.js's own JS takes about 5.5 µs: choosing and checking the program, the render list, the
   sort, the frustum test and the matrix maths.

Turning off three.js's per-object conveniences saves little while everything is in view.
`matrixAutoUpdate` off, frustum culling off and sorting off together save about 5% of the draws' CPU
time. Sharing saves more. Each extra geometry costs about 10 µs a frame and each extra material
instance about 7.6 µs, even when the material compiles to the same program. Share geometries and
materials between meshes wherever the look allows. The material type, a texture, fog and point
lights each add under 1 µs an object.

Merge static geometry into one mesh per area. Draw many copies of one small model as one
`InstancedMesh`. A `BatchedMesh` holds many different geometries in one draw through
`WEBGL_multi_draw`, at 0.6 µs a sub-draw, and takes 1,000 draws from 25 ms of CPU to 3.7 ms. It
moves cost to the GPU in exchange (section "Instancing and batching"), so merge what never moves and
batch what moves or is culled per object.

### 3. Keep visible triangles under about 250k, and index them

The GPU draws about 40k small, vertex-coloured Lambert triangles a millisecond through a 4x
multisampled target: 400k in 10.4 ms and 800k in 20.4 ms. The cost of a triangle depends mostly on
its vertices, and on its size on screen only once it is large.

1. Indexed geometry with shared vertices costs about 0.63 ms per 100k triangles against 1.0 ms for
   the same triangles unindexed, because the GPU shades a shared vertex once.
2. Vertex size counts. A 48-byte vertex (four float attributes) costs twice a 12-byte one, and a
   20-byte vertex of half floats and bytes costs about 20% more than 12 bytes. An attribute of three
   half floats, or one whose stride is not a multiple of 4 bytes, is converted on the CPU at every
   draw (section "Primitives").
3. Off-screen and zero-area triangles still cost half a visible one: the GPU transforms them before
   it can drop them. Culling objects on the CPU is what removes their cost.
4. Through three.js, triangles of 0.3 m cost 4.1 ms per 200k and triangles of 8 m cost 14.5 ms,
   because large triangles add fragment work.

### 4. Keep objects attached to the scene under a few thousand

three.js visits every attached object every frame, to update its matrix and to cull it, even when
it is out of view and never drawn. 20,000 attached objects that are all out of view cost 12.8 ms a
frame with `matrixAutoUpdate` off and 14.9 ms with it on. Detach what is not near the view, or set
`visible = false` on a group, which stops the traversal at the group. Turn `matrixAutoUpdate` off on
anything that does not move: with 4,000 boxes of which 400 are in view, it took the frame from 9.6 ms
to 7.0 ms of CPU. A group between the scene and a mesh costs about 1.3 µs a frame, or 0.5 µs with
`matrixAutoUpdate` off. A `Sprite` is an object and a draw call of its own: 2,000 sprites cost
21 ms of CPU, against 0.6 ms for 100,000 points in one `Points` object.

### 5. Draw a new program for the first time only where a hitch is hidden

A new program costs twice. The link takes 1–34 ms, and the driver then compiles the program's GPU
code at its first draw. The first draw's cost grows steeply with the shader's length (section
"Programs"): about 1 ms for a flat colour, 15 ms for 16 unrolled lights, 24 ms for 4 lights and 50
lines of maths, and 270 ms for 4 lights and 200 lines. The board has no shader cache between runs
(the harness turns Mesa's off) and no `KHR_parallel_shader_compile`, so every start pays for every
program again.

The driver compiles again when an existing program first draws into a framebuffer of another sample
count. Drawing a program into a single-sampled target or the canvas after drawing it into a 4x
multisampled target cost 23.6 ms for a 50-line shader, against 0.2 ms for an ordinary draw. A
different vertex format, blending, culling, a colour mask or a target of another colour format
caused no recompile.

The driver also compiles a program's vertex shader again when the last vertex shader that read
textures read a different number of them, even if the program itself reads none. In Long Day, a
`BatchedMesh` (its vertex shader reads two textures) drawn in place of a mesh whose vertex shader
reads one made every ordinary program drawn after it compile again, 148 ms for each of the two
longest. Reading the same number of textures in every vertex shader that reads any stopped it
(`pairVertexTexture` in `scenes/long-day/src/geom.ts`).

The rules that follow from these costs are listed here.

1. Use as few distinct programs as a look allows. three.js makes one program for each combination
   of material type, `defines`, `onBeforeCompile` and `customProgramCacheKey`, and for each set of
   attributes that changes its defines (such as vertex colours or a second UV set).
2. Draw each program once in `setup()` or behind a still shot, into every target it will draw into.
   Draw at most one new program in a frame that is shown.
3. Keep shaders short. A loop over an array of lights is unrolled into the program, and the first
   draw grows faster than the source does.

### 6. Fill is cheap except for fragment maths, unmipmapped minification and shadows

At 384x128 a full-screen layer is 49k pixels, and filling one costs little. A flat layer costs
0.014–0.021 ms, so 32 layers of overdraw cost about 0.7 ms. The fragment costs that do show are
these.

1. Maths in the fragment shader costs about 0.016 ms per `sin`/`cos` pair per layer: 8 pairs cost
   0.13 ms a layer and 32 pairs 0.68 ms. `mediump` saves nothing on this GPU.
2. Front-to-back depth testing removes nearly all of that cost from hidden pixels (8 pairs drop to
   0.018 ms a layer). Back to front, blended or discarding, every layer pays in full. Sort opaque
   objects front to back, as three.js does.
3. A texture minified without mipmaps is the one texture case that is expensive: 0.38 ms a layer at
   8x minification against 0.03 ms with mipmaps, because every pixel misses the texture cache.
   Generate mipmaps for any texture seen smaller than its size. Everything else about texturing is
   cheap at 1:1 (section "Fragments").
4. Shadows double the draw calls and add a depth pass whose cost grows with the map's area (section
   "Shadows").

### 7. Use 4x MSAA for antialiasing

4x MSAA costs the same as 2x on this GPU, and both cost little: about 0.17 ms a frame for the
resolve and nothing measurable per layer of RGBA8. On a scene of 100k triangles, 4x MSAA added 0.3
ms, FXAA 0.07 ms, 2x supersampling 0.25 ms and 4x supersampling 1.3 ms. Supersampling is the
antialiasing that grows with fill: a full-screen layer at 4x supersampling costs 14 times as much
as at 1x. Context antialiasing (`antialias: true`) cost the same on the GPU as an MSAA target, plus
1.7 ms of CPU.

A half-float target doubles the per-layer cost of RGBA8 (0.035 ms against 0.017 ms at 4x MSAA), and
`R11F_G11F_B10F` costs the same as half float. An RGBA32F target costs three times RGBA8. Use a
float target only when the look needs its range.

### 8. Upload textures from pixel data, never from a canvas

A texture uploaded from a canvas costs about 50 ms a megapixel: 206 ms for 2048x2048 and 780 ms
for 4096x4096. The same canvas read with `getImageData` and uploaded as a `DataTexture` costs 13 ms
plus 22 ms at 2048x2048, which is six times faster. Raw `texSubImage2D` of pixel data costs about
1.1 ms a megapixel, so a slot of 256x256 written into an existing texture costs 0.1 ms.
`generateMipmap` on 2048x2048 costs 1.7 ms of GPU time.

Geometry uploads through three.js cost about 1.2 ms a megabyte (64 MB in 78 ms), and raw
`bufferSubData` about 0.17 ms a megabyte. A small `bufferSubData` has a fixed cost of 11 µs, ten
times a uniform, so update one buffer per frame in one call. `getError` and `getParameter` cost 3
µs each, so keep them out of per-draw code.

### 9. Slice JS work into pieces of a few milliseconds

The board runs JS of the kind a scene does (three.js math, array building, object churn) four to
six times slower than an Apple-silicon Mac (section "JS speed"). A geometry build of 3 ms on a Mac is
about 15 ms on the board, half of a 30 fps frame. Work that runs in one frame on a Mac shows on the
board as a skipped frame. Spread any job of more than about 2 ms on a Mac over several frames.

## What each construct costs

These cases come from `scripts/boardbench/glbench.ts`, which calls WebGL2 directly with no
three.js. Each timed case is the median of 7 runs, with a `gl.finish()` around each run. "CPU" is
the time to issue the calls, and "GPU" (or plain "ms") is the time until `finish` returns.

### Calls

| Call | µs per call |
| --- | --- |
| `uniformMatrix4fv`, `uniform4fv` of 16 vectors | 0.1 |
| `enable`/`disable` | 0.45 |
| `bindTexture`, `useProgram`, `bindVertexArray` (alternating) | 0.73–0.8 |
| `drawArrays` or `drawArraysInstanced` of 2 triangles | 1.0 |
| `uniform4f` | 1.1 |
| `getUniformLocation` | 1.2 |
| `bindBufferRange` of a uniform buffer | 1.7 |
| `getError`, `getParameter` | 2.8–3.2 |
| `bufferSubData` of 64 bytes | 10.9 |
| a whole draw as three.js issues one (6 uniforms, a texture, a vertex array) | 10.9 |
| one sub-draw of `multiDrawArraysWEBGL` (100 a call) | 0.57 |

### Primitives

Each case draws 200k triangles (or their equivalent) into a 4x MSAA RGBA8 target of 384x128.

| Case | GPU ms per 100k |
| --- | --- |
| 12-byte vertices, unindexed, 1 px triangles | 1.0 |
| zero-area or entirely off screen | 0.55 |
| 8, 32 or 128 px triangles | 1.24–1.32 |
| indexed, with shared vertices | 0.63 |
| 48-byte vertices | 2.08 |
| 20-byte vertices of half floats and bytes | 1.21 |
| instanced: 1 triangle drawn 200k times | 2.08 |
| lines (300k segments) | 1.23 |
| points of 2 px | 3.06 |

The driver converts a vertex attribute on the CPU when the GPU cannot read it. At every draw it reads
the attribute back from the buffer, converts it and uploads the result, and it reads the index buffer
to find which vertices the draw uses. Two kinds of attribute are converted.

1. An attribute of three half floats is converted, because V3D's list of vertex formats
   (`v3d_screen.c` in Mesa 26.2.7) has one, two and four half floats and not three. The 20-byte
   vertices in the table use four and two.
2. An attribute whose stride or offset is not a multiple of 4 bytes is converted too.

The table times 40 indexed draws of 6,000 vertices and 9,000 indices each. It is the CPU time in
Mesa's V3D driver with no GPU behind it, on a Mac. The cost on a board has not been measured.

| Colour attribute | CPU ms a frame |
| --- | --- |
| three floats | 0.02 |
| three half floats | 0.93 |
| four half floats | 0.02 |
| three normalized unsigned shorts, in a stride of 8 bytes | 0.02 |

### Fragments

Each case draws 32 full-screen layers into a 4x MSAA RGBA8 target. Textures are 1024x1024 and
sampled at one texel a pixel unless the case says otherwise.

| Case | ms per layer |
| --- | --- |
| flat colour | 0.021 |
| blended | 0.021 |
| depth test, front to back | 0.018 |
| depth test, back to front | 0.020 |
| `discard` half the pixels | 0.022 |
| `discard` with a depth test | 0.024 |
| writes `gl_FragDepth` | 0.021 |
| `fwidth` | 0.021 |
| 1 texture tap, linear or nearest | 0.022–0.023 |
| 4 texture taps | 0.052 |
| a dependent read (one tap's result offsets the next) | 0.085 |
| 1 tap of a 4096x4096 texture | 0.10 |
| 1 tap of RGBA16F, RGBA32F, ETC2 or ASTC 4x4 | 0.021–0.034 |
| 1 tap minified 2x, no mipmaps | 0.034 |
| 1 tap minified 8x, no mipmaps | 0.38 |
| 1 tap minified 8x, ETC2, no mipmaps | 0.097 |
| 1 tap minified 8x, mipmapped, with or without 16x anisotropy | 0.031 |
| 8 `sin`/`cos` pairs | 0.13 |
| 8 pairs, depth test front to back | 0.018 |
| 8 pairs, depth test back to front, or blended | 0.13 |
| 32 pairs (`highp` or `mediump`) | 0.68 |
| 32 pairs, skipped by a branch on half the pixels | 0.52 |
| 4 render targets (MRT) | 0.063 |

### Targets

Each case fills 32 flat layers. "One layer" is the cost of a frame of a single layer, which
includes the target's clear and its resolve.

| Target | ms per layer | One layer ms |
| --- | --- | --- |
| RGBA8, no MSAA | 0.014 | 0.09 |
| RGBA8, 2x or 4x MSAA | 0.017 | 0.26 |
| RGBA8, no depth buffer | 0.013 | 0.05 |
| RGBA16F, no MSAA | 0.025 | 0.10 |
| RGBA16F, 4x MSAA | 0.035 | 0.36 |
| R11F_G11F_B10F, 4x MSAA | 0.034 | 0.32 |
| RGBA32F, no MSAA | 0.047 | 0.13 |
| RGBA8 at 1536x512 (4x supersampled) | 0.20 | 1.04 |

### Antialiasing

Each method draws the same scene of 100k triangles of 2 px, about four layers deep, with a few
lines of maths per pixel, and ends on the canvas. "With readback" adds the `readPixels` of the
canvas.

| Method | GPU ms | With readback ms |
| --- | --- | --- |
| straight to the canvas, no antialiasing | 3.11 | 3.58 |
| no-AA target, then a pass to the canvas | 3.16 | 3.66 |
| no-AA target, then FXAA | 3.23 | 3.70 |
| 2x MSAA target, resolved by a blit, then a pass | 3.44 | 3.91 |
| 4x MSAA target, resolved by a blit, then a pass | 3.44 | 3.91 |
| 2x supersampled (768x256), then a downsampling pass | 3.41 | 3.95 |
| 4x supersampled (1536x512), then a downsampling pass | 4.50 | 5.11 |
| straight to an `antialias: true` canvas | 3.40 (plus 1.7 ms CPU) | 3.79 |

### Transfers

| Transfer | ms |
| --- | --- |
| `bufferSubData`, 1 KB | 0.017 |
| `bufferSubData`, 64 KB | 0.023 |
| `bufferSubData`, 1 MB | 0.18 |
| `bufferSubData`, 8 MB | 1.3 |
| `texSubImage2D` RGBA8, 64x64 | 0.03 |
| `texSubImage2D` RGBA8, 256x256 | 0.09 |
| `texSubImage2D` RGBA8, 1024x1024 | 1.35 |
| `texSubImage2D` RGBA8, 2048x2048 | 4.5 |
| `generateMipmap`, 2048x2048 | 1.7 |
| `readPixels` 384x128 RGBA8 | 0.40 |
| `readPixels` 384x128 RGBA32F | 1.7 |
| `readPixels` into a pixel buffer with a fence, collected a frame later | 0.10 + 0.22 |
| `blitFramebuffer` resolving 4x MSAA at 384x128 | 0.19 |

### Programs

| Shader | Fragment source | Compile ms | Link ms | First draw ms | Later draws ms |
| --- | --- | --- | --- | --- | --- |
| flat colour | 211 chars | 1.1 | 0.8 | 1.0 | 0.18 |
| 1 light | 345 chars | 1.4 | 1.4 | 1.5 | 0.18 |
| 4 lights | 750 chars | 2.1 | 2.5 | 2.5 | 0.18 |
| 16 lights, unrolled | 2.4k chars | 3.5 | 9.2 | 15.4 | 0.20 |
| 4 lights and 50 lines of maths | 2.9k chars | 4.9 | 9.4 | 24.5 | 0.24 |
| 4 lights and 200 lines of maths | 9.3k chars | 14.6 | 33.5 | 270 | 0.24 |

A program of 4 lights and 50 lines, already drawn into a 4x MSAA RGBA8 target, was then drawn with
one thing changed.

| Change | Draw ms |
| --- | --- |
| nothing | 0.20 |
| a vertex array of another format (half floats and bytes) | 0.22 |
| blending on | 0.21 |
| face culling on | 0.21 |
| colour mask changed | 0.20 |
| an RGBA16F 4x MSAA target | 0.31 |
| an RGBA8 target without MSAA | 23.6 |
| the canvas (the default framebuffer) | 23.5 |

## What three.js features cost

These cases come from `scripts/boardbench/bench.ts`, a three.js scene drawn through a 4x
multisampled half-float target, a pass onto the canvas, and `drawImage(gl.canvas)`. Each case is
measured over 90 frames after 20 frames of warm-up. "CPU" is the time to issue the frame's draws,
"GPU" is a `gl.finish()` after them, and "frame" is `render()`'s whole time, which includes the
1.2 ms readback. The harness adds about 3 ms to each frame outside `render()`.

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
| no multisampling | 4.3 |
| 2x or 4x multisampling | 6.0–6.1 |
| fog | no measurable difference |

### Materials and lights

These cases draw 200k triangles in 100 meshes, lit by a sun and a hemisphere light, with fog.

| Case | CPU ms | GPU ms | Frame ms |
| --- | --- | --- | --- |
| `MeshBasicMaterial` | 3.0 | 4.6 | 8.3 |
| `MeshNormalMaterial` | 2.5 | 4.5 | 8.2 |
| `MeshLambertMaterial` | 2.9 | 5.6 | 9.9 |
| `MeshToonMaterial` | 3.1 | 6.2 | 10.0 |
| `MeshPhongMaterial` | 2.9 | 6.6 | 10.5 |
| `MeshStandardMaterial` | 3.0 | 6.6 | 10.5 |
| `MeshPhysicalMaterial` with clearcoat | 2.8 | 6.5 | 10.3 |
| Lambert and 1 point light | 3.0 | 6.2 | 10.0 |
| Lambert and 4 point lights | 2.8 | 6.4 | 10.3 |
| Lambert and 8 point lights | 3.2 | 6.7 | 10.6 |
| Standard and 4 point lights | 3.2 | 6.9 | 10.9 |
| every material transparent, sorted and blended | 2.9 | 6.1 | 10.0 |

### Shadows

The sun casts shadows from every mesh onto every mesh and the ground. The CPU cost rises because
every mesh is drawn twice.

| Shadow map | CPU ms | GPU ms | Frame ms | fps |
| --- | --- | --- | --- | --- |
| none | 2.9 | 5.6 | 9.9 | 60 |
| 512, `BasicShadowMap` | 5.7 | 6.4 | 13.1 | 60 |
| 1024, `PCFShadowMap` | 6.0 | 9.1 | 15.9 | 58 |
| 1024, `PCFSoftShadowMap` | 5.6 | 9.3 | 16.5 | 55 |
| 1024, `VSMShadowMap` | 5.8 | 17.8 | 24.3 | 37 |
| 2048, `PCFShadowMap` | 5.3 | 19.1 | 25.5 | 35 |

### Instancing and batching

| Case | Draws | CPU ms | GPU ms | Frame ms | fps |
| --- | --- | --- | --- | --- | --- |
| 200k triangles in 100 meshes | 102 | 2.9 | 5.6 | 9.9 | 60 |
| 200k triangles in 400 meshes | 399 | 8.8 | 6.9 | 17.3 | 52 |
| the same 400 as one `BatchedMesh` | 3 | 3.3 | 11.7 | 15.4 | 59 |
| 200k triangles in 1,000 meshes | 983 | 25.0 | 2.6 | 28.0 | 31 |
| the same 1,000 as one `BatchedMesh` | 3 | 3.7 | 15.5 | 20.6 | 44 |
| 2,000 `Sprite`s | 1,413 | 21.4 | 0.7 | 23.3 | 38 |
| 100,000 points in one `Points` | 2 | 0.6 | 1.8 | 3.5 | 60 |

An `InstancedMesh` of 200k triangles takes 7.2 ms of GPU time against 5.5 ms for the same triangles
merged into one mesh, and 800k take 27.2 ms against 20.4 ms. The GPU time
of the 1,000-mesh case is low because the GPU works while the CPU is still issuing draws, so the
split undercounts it.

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

### Program links

The time `renderer.compile` takes per program, for three.js's built-in materials:

| Material | Link ms per program |
| --- | --- |
| `MeshBasicMaterial` | 6.8 |
| `MeshLambertMaterial` | 10.2 |
| `MeshLambertMaterial` with a texture | 10.9 |
| `MeshLambertMaterial` with a `discard` driven by a uniform | 11.8 |
| `MeshPhongMaterial` | 14.0 |
| `MeshStandardMaterial` | 19.4 |
| Lambert with 8 or 32 octaves of noise | 12.8–16.6 |

The first draws of these programs cost 1.5 ms at the median and 10–27 ms at the worst.

### Hidden work each frame

Four three.js and shader habits cost a scene of about 200 draws about 10 ms of a night frame on the
board between them, without adding a draw call or a triangle to its counts. A CPU profile shows
the first three as `getProgram`, `getParameters` and `getProgramCacheKey` called from `setProgram`,
and as `bufferSubData` under `WebGLAttributes.update`. A `gl.finish()` wait that grows with lit
pixels shows the fourth.

A material that is both transparent and `DoubleSide` is drawn twice for each object, back faces
then front. Each pass marks the material for update, so three.js works out its program again
before both draws. Setting `forceSinglePass: true` draws it once. The picture stays the same
wherever the blending does not depend on order: additive blending, or one colour and opacity with
`depthWrite` off. Removing this and the next habit saved 5–6 ms a frame.

A material shared between an `InstancedMesh` and a plain `Mesh` switches between its instanced
and plain programs at every change of mesh, and each switch works its program out again. A second
material with the same settings for the instanced meshes links no extra programs, since both
variants already exist.

An `InstancedMesh` marked with `instanceMatrix.needsUpdate` uploads its whole instance buffer,
whatever its `count`. A crowd sized for 2,400 instances that draws 50 sends 150 KB a frame.
`addUpdateRange(0, count * 16)` before the mark uploads only the drawn instances, and a mesh with
a `count` of 0 needs no upload. This saved about 0.5 ms a frame.

A fragment shader that loops over a uniform array reads each element from memory through the
texture unit, because the index varies. A loop over 32 lamps at every lit pixel cost 3.5 ms of GPU
time a frame, and a loop over 12 headlights 2.8 ms. Painting the lamps' light into a 256x256
texture on the CPU, and reading it once per pixel, took the 3.5 ms down to about 0.5 ms of CPU
painting and upload. Writing the loop out with a constant index avoids the memory read but makes
the program link several times slower (see "Programs").

A long fragment shader can run out of registers. V3D has 64 for the values a pixel is holding, and
the compiler spills what does not fit to memory: each **spill** is a write and each **fill** a read,
at every pixel. A Mac's GPU and SwiftShader show no sign of it. Mesa 26.2.7's own compiler, built
with its no-op V3D 7.1 device (`drm-shim`) and run with `V3D_DEBUG=shaderdb`, gave these counts for
Long Day's building shader (`scenes/long-day/src/facade.ts`):

| Building shader | Instructions | Spills | Fills |
| --- | --- | --- | --- |
| before the blinds and shop goods | 1,897 | 0 | 0 |
| with them | 2,661 | 12 | 16 |
| with them, reordered, in every town but Storybrook | 2,244 | 0 | 0 |
| the same near Storybrook, with its paper finish | 2,582 | 5 | 6 |
| near Storybrook, without the blinds and shop goods | 1,935 | 0 | 0 |
| whole, with headlights skipped above their reach | 2,263 | 0 | 0 |
| away from the truck, in every town but Storybrook | 1,699 | 0 | 0 |
| away from the truck, near Storybrook | 1,395 | 0 | 0 |

These are counts from the compiler, and what a spill costs in milliseconds has not been measured on a
board. What brought the spills down was finishing one part of the pixel (its light, its tint) before
starting the next, holding a colour as a number until it is mixed, and leaving a town's own effect
out of the program elsewhere. A branch on a uniform is not enough, because the inputs of a branch that
is never taken still hold registers.

A `discard` costs a program the early depth test even when it never fires. Mesa's compiler turns the
test off for any program that contains one, so every hidden pixel is shaded in full. Long Day's
buildings can turn see-through in front of the truck, which takes a `discard`. The blocks out of
reach of that, and of the truck's dome lights, are drawn with a second program without either
(`pickBuildings` in `scenes/long-day/src/longday.ts`). Counted over 48 frames in each of seven
towns, with the driver's rule modelled on a Mac, the building pixels shaded fell by 47–68%. What
that saves in milliseconds has not been measured on a board.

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

## three.js against direct WebGL

These cases come from `scripts/boardbench/overhead.ts`. Each draws a grid of lit boxes (12
triangles each, all in view unless the case says otherwise) onto the canvas through three.js with
`MeshLambertMaterial`, or through WebGL2 calls made directly with a program of the same lighting.
The direct path draws three.js's own vertex and index arrays, sorted once by program and geometry.
"Model matrix per box" uploads each box's model matrix and multiplies by the camera in the shader.
"three's matrix work" also does in JS what three.js does per object: a frustum test, the model-view
matrix and the normal matrix, uploaded as two uniforms.

Each case is the median of 60 frames after 8 frames of warm-up, and the whole list ran three times,
round after round. The tables give the median of the three rounds, and the range across them in
brackets where it is wider than 0.2 ms. "CPU" is the time to issue the frame, and "total" adds the
wait for the GPU. The board was at 80–83 °C, and the soft temperature limit was active for parts of
the run, with the CPU at 2.31–2.4 GHz.

### Per object

| Boxes | Path | CPU ms | Total ms | CPU µs a box |
| --- | --- | --- | --- | --- |
| 0 | three.js | 0.04 | 0.10 | |
| 0 | direct | 0.02 | 0.11 | |
| 100 | three.js as is | 1.45 | 1.57 | 14.5 |
| 100 | three.js, `matrixAutoUpdate` off | 1.47 [1.45–2.11] | 1.58 | 14.7 |
| 100 | three.js, also no culling or sorting | 1.42 | 1.53 | 14.2 |
| 100 | direct, model matrix per box | 0.59 | 0.72 | 5.9 |
| 100 | direct, three's matrix work | 0.85 | 0.99 | 8.5 |
| 400 | three.js as is | 5.88 | 6.12 | 14.7 |
| 400 | three.js, `matrixAutoUpdate` off | 5.82 | 6.07 | 14.6 |
| 400 | three.js, also no culling or sorting | 5.62 [5.39–5.69] | 5.87 | 14.1 |
| 400 | direct, model matrix per box | 2.16 | 2.39 | 5.4 |
| 400 | direct, three's matrix work | 3.29 | 3.53 | 8.2 |
| 1,000 | three.js as is | 14.79 [14.26–15.04] | 15.25 | 14.8 |
| 1,000 | three.js, `matrixAutoUpdate` off | 14.49 [13.69–14.50] | 14.96 | 14.5 |
| 1,000 | three.js, also no culling or sorting | 14.03 [13.56–14.48] | 14.50 | 14.0 |
| 1,000 | direct, model matrix per box | 5.08 | 5.50 | 5.1 |
| 1,000 | direct, three's matrix work | 7.34 [7.32–7.84] | 7.79 | 7.3 |

An empty frame costs nearly nothing on either path, so three.js's cost is per object.

### One change at 400 boxes

Each row changes one thing from the 400-box rows above (three.js as is, and direct with a model
matrix per box). The direct path has no column for the three.js features, whose per-object cost on
a direct path depends on how it is written.

| Change | three.js CPU ms | Direct CPU ms |
| --- | --- | --- |
| none | 5.88 | 2.16 |
| a geometry (vertex array) each | 10.08 | 4.78 |
| a material instance each, one program | 8.93 | 3.00 |
| 8 programs, 50 boxes each | 6.13 [6.02–6.46] | 2.20 |
| into a 4x MSAA half-float target, resolved | 6.18 [6.11–6.37] | 2.26 |
| `MeshStandardMaterial` | 5.99 | |
| Lambert with a mipmapped texture | 6.19 | |
| fog | 6.09 | |
| 4 point lights | 6.11 | |
| each box 3 groups deep | 7.39 | |
| each box 3 groups deep, `matrixAutoUpdate` off | 6.40 | |

### Objects out of view

| 4,000 boxes, 400 in view | CPU ms | Total ms |
| --- | --- | --- |
| three.js as is | 9.58 [8.16–10.18] | 9.83 |
| three.js, `matrixAutoUpdate` off | 6.96 [6.62–7.53] | 7.21 |
| direct, with a frustum test in JS | 3.44 | 3.69 |
| direct, every box drawn | 21.62 [20.68–21.93] | 22.46 |

An object out of view costs three.js about 1 µs a frame, or 0.3 µs with `matrixAutoUpdate` off,
against 0.04 µs for the direct path's frustum test in JS.

### Triangles

| 100 boxes of 4,800 triangles | CPU ms | Total ms | GPU wait ms |
| --- | --- | --- | --- |
| three.js | 1.53 | 2.22 | 0.70 |
| direct | 0.58 | 1.28 | 0.71 |

The GPU's work is the same on both paths. three.js costs only CPU time, and that cost grows with the
number of objects drawn, not with their triangles.

### Where three.js's time goes

A V8 CPU profile of three.js drawing 1,000 boxes for 1,500 frames attributes the time inside
`renderer.render` as follows. oxgl's native calls are counted in the JS function that makes them.
The profiler slows the run a little, to 13.6 µs a box.

| Part | Share | µs a box |
| --- | --- | --- |
| `drawElements` (oxgl and the driver) | 30% | 4.1 |
| `uniformMatrix4fv` and `uniformMatrix3fv` (oxgl and the driver) | 29% | 4.0 |
| three.js's uniform code around them (`setValueM4`, `setValueM3`, `copyArray`) | 7% | 1.0 |
| the rest of `renderBufferDirect` and `setProgram` (program and material checks, binding state) | 18% | 2.5 |
| the scene traversal (`updateMatrixWorld`, `projectObject` with its frustum test, the sort) | 8% | 1.0 |
| other three.js work | 7% | 1.0 |

## JS speed

The same pure-JS work, run with the release's Node on the board and with Node on an Apple-silicon
Mac, took these times:

| Work | Mac ms | Board ms | Ratio |
| --- | --- | --- | --- |
| 20,000 boxes transformed into arrays | 5.1 | 27.7 | 5.4 |
| 20,000 `Object3D`s made and their matrices updated | 27.3 | 157.4 | 5.8 |
| 300,000 small objects made and sorted | 27.4 | 112.1 | 4.1 |
