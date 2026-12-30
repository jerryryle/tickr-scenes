# Plan: a clay city for Long Day

The clay city is a special city in which everything is modelling clay: the buildings, the streets, the
truck, the crew and the people. We sculpt it with a small tool of our own on the Mac, and the board
only draws finished meshes. The claymation library goes away entirely.

The work has five stages, and the first four are done. What was built is described in `scenes/long-day/docs/long-day-cities.md`,
"Kneadham, the clay town", which is right wherever this plan differs from it. Numbers called estimates have not been measured.

## What the prototype settled

1. The library's own material is out. It took 26 ms of a frame on the board at the median, and 2.2 s for its first draw.
2. Our short clay material is affordable. With Long Day's lamplight at night it took 8.0 ms at the
   median and 10.5 ms at the 90th percentile, for about 185,000 triangles.
3. Shadows that move fitted in the prototype (8.4 ms and 13.6 ms), but inside Long Day they cost 9 to 10 ms a
   frame, so the city has none (stage 2's results).
4. The prototype drew no simulation, see-through buildings, hills, exact fog or weather. Their cost
   together with clay is unknown until stage 2.

## The sculpting tool

The tool builds most shapes straight at the size the board draws. The prototype sculpted 3.7 million
triangles and simplified them to about 50,000, which spent most of its time on detail it threw away and
crumpled small parts such as far windows.

### Shapes

Six shapes are built directly, each with a near and a far version made on purpose:

1. **Slab** is a rounded box: walls, storeys, doors and car bodies.
2. **Lathe** is an outline turned round an axis: tanks, wheels, cups and hats.
3. **Ball** is a low-detail ellipsoid.
4. **Tube** follows a path: coils, rods, rings, sills and letters.
5. **Frame** is a window or door surround, square or arched, with its pane.
6. **Sheet** is a swept surface: ground, awnings and gables.

A seventh, **melt**, is for shapes that flow into each other, such as tree crowns, a loaf roof, clouds
and torsos. It is the only one that sculpts and then simplifies, and each piece has its own triangle budget.

### What happens to every model

1. Lumps and dents are pressed into the pieces, and the pieces are put in place.
2. Faces buried inside other pieces are dropped.
3. The dark creases (occlusion) are worked out over the whole model.
4. One bend leans and bellies the whole building, so the windows stay in its walls.
5. The model is packed with 16-bit positions and indices, and one-byte normals and colours.

Every piece takes its random numbers from its own name, so adding a window leaves the rest of the
building as it was. The same source always gives the same bytes.

### Size and dependencies

1. The tool is about 800 lines (estimate), against the library's 6,352. It needs none of the library's
   WebAssembly, worker threads or caches.
2. A building is about 2,100 triangles near and 500 far, and 58 KB for both (estimates). The prototype's are 2,300 to
   3,000 near, and 87 KB on average.
3. It is written afresh from the general methods, with none of the library's code copied, so it carries no
   licence notice. If any code is copied after all, the library's MIT notice goes with it.
4. `melt` uses `meshoptimizer` to simplify. We already have it through three.js's types, and it becomes a declared
   development dependency. Nothing from it reaches the board.

### The risk

Creases are stored at the corners of triangles, and a simple wall has few corners. The dark line round
a window may vanish. The remedies are extra corners round each opening, or a dark outer edge on the frame.
Stage 1 tests this first, on one building.

## Inside Long Day

Long Day has no way to load a finished mesh today, since its buildings are drawn from recipes on the
board. The clay city adds one, and it is the largest change to shared code:

1. The models are packed into a third asset beside the world and the designs.
2. A clay building's recipe holds only its model, its place and its tint.
3. Each 60 m chunk of the city merges its models into four meshes, a few models at a time, in the time a frame
   already allows for building chunks.
4. A chunk has a mesh for each quarter of its ground. The mesh holds the near and far versions, and draws one of them by the quarter's distance. Fizzlebury averages
   about seven buildings a chunk. At that density near models alone would be about 15,000 triangles a
   chunk against 3,700 for far ones (estimates), so the frame limit depends on this switch.
5. Positions become ordinary floats when merged, because the code that hides unseen buildings reads them that way.

Each building also declares what a mesh cannot say: a flat door with its opening and step, its wall
boxes, its lamps and glowing windows, and anything over the pavement. Unlike the other special cities,
the clay city hides the chunks behind its buildings, since its buildings stand still.

The clay material is a program of its own that carries the lamplight, the see-through cut, the driver's
spot and the fog. Its first draw took 81 ms on the board, plus 30 ms to link, so it is drawn once ahead of the city
like the other special cities' materials.

The truck is hollow, with a real cargo box and cab. The prototype's is solid, which is why its cargo
light shone on the outside of its doors. Every door, ramp, gate and light keeps its present place, so the crew's work is unchanged.

Everything glides, as in the other cities. Stepped poses were rendered in stage 2 and turned down, because they did
not evoke stop motion.

## The city

These are proposals to react to. The history is written in full before any building is designed.

1. **The idea.** Everyone in town knows that they are clay, and the town is run accordingly. Fizzlebury already
   has bent houses and nonsense, and Storybrook has paper and children, so this town keeps to what clay does:
   thumb marks, seams, squashing, softening and being used again.
2. **Laws that shape the buildings.**
   1. Nothing is demolished. An old building is rolled into a ball and used again.
   2. Colours that are rolled together turn brown, so each quarter keeps to its own. The oldest quarter predates
      the rule and is marbled.
   3. Clay sags, so anything over three storeys has a wire frame inside. It shows at the top of the towers.
   4. Clay softens in the sun, so sunny fronts have deep awnings and the older ones lean.
3. **The landmark** is the Kiln, with a dock, where things are baked when they are meant to last.
4. **The names.** The working town name is Kneadham. The style is `putty` in code, because Brickport's brick already uses `clay`.
5. **The models.** Quarters share a library of about 60 buildings, varied by tint, sign and awning. At 58 KB each they come to about 3.5 MB.

## Stages

Each stage ends with something to look at, and the work stops there until you say what is next.

### Stage 1: the sculpting tool, on a few models

1. Write the tool, and rebuild the bakery with it. Settle the creases.
2. Rebuild the rest of the prototype's street, with backs on the buildings and rounder corners.
3. Show the library's street beside ours, by day and night, in stills and video.
4. **To pass:** you like ours at least as well, no model has a hole, and near buildings stay within 2,500 triangles.

Afterwards nothing in the repo uses the library.

### Stage 2: one clay street inside Long Day

1. Add the mesh asset, the chunk merge, the clay material and the near and far switch.
2. Build one test street with the hollow truck and one full delivery.
3. Time it on a board, day and night, with everything the prototype left out.
4. Render and time the choices of look side by side: moving shadows or none, and whether vehicles glide or
   move in steps. They come to you with those renders.
5. **To pass:** the street stays within 250,000 triangles, 200 draws and 33 ms a frame, and no other
   city's picture changes.

The timing stops the board's normal programme while it runs, so I ask before it.

#### Results (2026-12-29)

The user chose no cast shadows and movement that glides. The street is Foundry Falls drawn in clay by a test render
(the run spec's `clay`, `scenes/long-day/tools/run/putty.ts`), and the logs are in `results/city-2026-12-29/`.

| Version, over the same drive | Median, day | Median, night | Frames over 33 ms, night |
|---|---|---|---|
| Foundry Falls as it is | 18.1 ms | 21.5 ms | 14 of 1,672 |
| Clay | 23.8 ms | 28.6 ms | 56 of 1,557 |
| Clay with cast shadows | 32.8 ms | 38.4 ms | 640 of 668 |

1. Triangles are cheap. In one held view, 226,000 took 21.0 ms by day and 25.1 ms at night, and 446,000 took 23.1 ms and 28.1 ms.
2. The most triangles in a frame were 274,000 on the board, over the limit of 250,000, and the most draws in a second's average were 135.
3. Showing the near models out to 110 m, in place of 70 m, took the night drive's median from 28.6 ms to 29.3 ms.
4. The first frame takes about 3 s longer than Foundry Falls' does (11.4 s against 8.5 s). This is still to be worked on.
5. All 12,116 chunks of four cities (Foundry Falls without clay, Fizzlebury, Midtown and Futura), and 48 frames of deliveries in the first two, match the code before this work.

### Stage 3: the history and the plan of the town

1. Write the history, with its zoning, laws and the reasons for them.
2. Lay out the quarters and streets, and list the models that each needs.
3. Show sample buildings from every quarter.

The work is done and shown, and waits for a verdict:

1. The history is in `scenes/long-day/docs/histories/kneadham.md`, with the laws and a list of every model by quarter.
2. The town first kept Foundry Falls' street plan, and has had one of its own since stage 5. Its ring is the potter's wheel, its water parts the quarters and it has
   four downtowns, one to a party. The user is open to a new plan. The straight grid is its weakness, so some streets may
   be bent in stage 4. `scenes/long-day/tools/puttytown.ts` holds the quarters' borders and the new street names.
3. The sixteen samples are in `models/quarter-*.ts`. The eleven earlier buildings were recoloured to their quarters.
   `models/try.sh` sculpts one file alone, and `models/streets.sh` draws a street of each quarter.

### Stage 4: build the town

1. Sculpt the buildings, the street furniture and trees, the traffic, the people and crew, and the cargo. These
   can be built in parallel.
2. Lay out the city, its roads, stops and doors, and the Kiln.
3. Add the sky, the weather, the seasons and the way the look fades in on the road.
4. Show it driving and delivering, day and night, as each quarter is finished.

#### Results (2026-12-29)

1. The town is built, and it has replaced Foundry Falls.
2. The borrowed cartoon trucks were turned down. Of three designs drawn for the town (a folded parcel, a coil pot and a beast of
   burden), the user chose the beast, and turned it down in stage 5. Seconds 15 to 44 of one delivery in Slabside by day, on the board:

| Truck | Median | 90th percentile, at worst | Most triangles |
|---|---|---|---|
| The borrowed cartoon | 19.5 ms | 23.6 ms | 202,286 |
| Folded parcel | 18.0 ms | 23.7 ms | 216,015 |
| Coil pot | 19.1 ms | 22.2 ms | 220,637 |
| Beast of burden, before its last touches | 19.0 ms | 23.2 ms | 214,782 |

### Stage 5: finish

The drive in from the road was over 250,000 triangles for about 31 s in a row, against a limit of 20 s. Three changes that do not show
brought it to about 4 s: distant versions of the buildings, trees and lamps, one mesh for a whole distant tile, and longer
pieces in the straight freeway through a town. At most 194 draw calls are left, against a limit of 200.

Every program that the clay finish needs is now compiled on the road, before the town's land arrives. Six had been compiling
as the truck drove in, five of them in one frame, because the stand-ins drawn to warm them up had lost their hooks or had another
vertex layout. Only the short program of the logo on the clay truck still compiles as it is first drawn.

1. Time the whole city on a board, including the drive in from the road.
2. Update the docs and the tests that list cities, and run the full check.
3. Open one pull request for the city.

#### Results (2026-12-30)

1. The town has a street plan of its own, with no motorway (`scenes/long-day/tools/puttytown.ts`).
2. The beast of burden was dropped. Of four designs, the user chose the truck pressed with a thumb for the Ryder fleet, and the
   one made of modelling-clay bars drives in the town's traffic.
3. The finished town was timed on test board 03. The logs and each run's spec are in `results/kneadham-2026-12-30/`, and `sum.mjs` there
   makes this table from 15 s into each run:

| Run | Median | 90th percentile, at worst | Most triangles | Most draws | Frames over 33 ms |
|---|---|---|---|---|---|
| Delivery in Slabside, day | 15.6 ms | 20.5 ms | 179,400 | 77 | 1 of 457 |
| Delivery in Slabside, night | 17.5 ms | 21.9 ms | 185,652 | 74 | 1 of 699 |
| Delivery in Pinchbeck, day | 15.3 ms | 20.3 ms | 200,950 | 71 | 1 of 519 |
| Delivery in Coilham, night | 18.3 ms | 21.5 ms | 229,605 | 97 | 2 of 824 |
| Drive in, noon | 17.3 ms | 34.5 ms | 251,595 | 128 | 9 of 1,651 |
| Drive in, evening | 20.7 ms | 41.7 ms | 216,991 | 118 | 23 of 1,658 |
| The road where the town's programs compile | 13.6 ms | 291.2 ms | 144,543 | 89 | 26 of 1,571 |
| A jam filmed from inside a tree | 18.4 ms | 21.4 ms | 286,800 | 131 | 1 of 425 |

4. The road's stalls, of up to 291 ms, are its programs compiling, on open road before the town comes into view.
5. The jam's shot had more triangles than the limit allows for its length. Its camera now stands clear of the tree
   (`scenes/long-day/src/director.ts`, "clowns"), where the same jam has 163,000.
6. The drive in at evening and the road were the only runs timed with the vehicles' own program warmed up as fleets alone. The
   other runs tried to compile it for a single object as well, which failed with an error in the log and drew nothing.

## Where the city goes

I recommend that it replaces Foundry Falls, the most boring city in the catalogue in my judgement. Every
ordinary city has a dressing of its own, and Foundry Falls has the thinnest set I found. In 12 random moments of each of
six cities, its streets were mostly pale grey walls and dock doors.

1. **What is lost.** Its glass-roofed works, two blast furnaces, lantern-like water towers, two bell towers and the small arts
   quarter on its canal go, with its history and its dressing.
2. **What it costs.** One test names it, and no other city's history does. Its roads and its position in the
   catalogue pass to the clay city.
3. **The runner-up** is Steelton, which is nearly as grey but has turning cranes and enamelled panels. Three tests name it.

Adding a 36th city instead keeps every city, and needs a place on the map and new roads to its neighbours.

This choice is not needed until stage 3.
