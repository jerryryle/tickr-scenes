# Positions in Long Day

Long Day names a place in several frames, and most position mistakes come from passing a value in
one frame to an input that expects another. The two frames met most often are **world metres**, a
point on the ground, and **block keys**, a block's integer name such as `-4,2`. Before passing a
position on, check which of the two the source gives and which the input wants. The tables under
"Which input takes which" and "What the tools print" say so for each one.

## The frames

### World metres

A **world position** is (x, z) in metres, with y up. +x is east and +z is south, so north is -z
(`src/world-roads.ts` WORLD_PLACES, `src/cityfile.ts` gate `dir`). A heading h points along
(cos h, -sin h), so h = 0 faces east and h = π/2 faces north, and h grows turning left
(`src/citygraph.ts`, the conventions at the top).

Every city is laid out round its own origin, and city files store world metres rounded to 1 cm
(docs/long-day-cities.md, "The file follows these conventions"). A catalogue town spans about
-711 m to +700 m on each axis. Grid line i lies at `i * 60 + 9` (`src/cityplan.ts` at0). No
per-city offset is stored anywhere. The road out of one city is moved into the next city's
coordinates when the truck crosses over (`src/country.ts`, "Cities share the world's axes").

The code calls these the **journey's coordinates**. Plans, sites, specs and tests all use them.
After the truck drives on into the next city during playback, the rendered scene can sit at an
offset from them, which `worldOffset()` gives (`src/longday.ts`). A test camera that takes journey
metres adds that offset itself (`view=at:`, `jam=`). `view=eye:` does not add it, so its
positions are raw scene coordinates.

### Block keys

A **block key** (kx, kz), also written (bx, bz), is a block's integer name. The old square grid
gave it, and every input that names a block takes it: `plan.blockOf`, `siteLayout`, `kerbDoors`,
`facilityAt`, `holdsNoStop`, a stop's `at` and `view=block:`.

A key is a name looked up in a table, so no formula turns a key into a position.
`graph.block(kx, kz)` returns the block, and its centroid `B.cx, B.cz` is its world position. A
catalogue city stores each block's key as `k` on its block line. A generated graph makes the key
from the centroid as `floor((c - 9) / 60)` on each axis and adds 1000 to kz when two blocks fall
in one cell (`src/citygraph.ts` findBlocks).

On a square grid block the centre is close to `(kx * 60 + 39, kz * 60 + 39)`. Storybrook's block
`k: [-11, -12]` has its label at `[-621, -681]`, for example. Warped and organic blocks match this
only roughly, so use the centroid whenever the plan is to hand.

The door test and `make redoor` look at blocks whose `kx + kz` is even and skip the rest. That
filter samples every other block to save time. Odd keys are real blocks, not streets.

### Node keys and junction names

A **node key** (kx, kz) names a junction, the graph's node, as a block key names a block. It is
the old grid's line pair (ix, iz), a key space of its own: node `-3,-11` and block `-3,-11` are
different places. A **junction name** joins the names of the streets that meet there with " & ",
as "38th St & Bryant Ave" (`CityGraph.junctionName`). Many junctions share a name with another,
and `Journey.nodeAt`, which takes either form, asks for the key where a name is ambiguous.

### Block ids and file indices

Two other integers also number blocks, and neither is a block key.

1. `B.id` is the graph's own order, the order `findBlocks` meets the blocks in
   (`src/citygraph.ts`). The contents recorder keys recipes by it (`"b<id>"`, `src/contents.ts`).
2. The **file index** i is a block line's place in a city file's `blocks`. A contents file
   (`<name>-contents.ts`) lists recipes by it (`src/cityfile.ts`).

Do not assume the two agree. A block line's `at` is a world-metre label point inside the block,
and `graph.blockAt(x, z)` finds the block that holds a world point. That pair turns a file index
into a block (`tools/redoor.ts` does it to print each block's key).

### Tiles

A **tile** is a 60 m square, `(floor(x / 60), floor(z / 60))` (`src/citygraph.ts` TILE). The
graph buckets nodes, streets and blocks by the tile that holds their anchor. Chunk contents are
built in coordinates local to the tile, whose world origin is `(cx * 60, cz * 60)`, the value
`CONTENTS.ox, CONTENTS.oz` holds while a tile is built (`src/city.ts`). A tile's random stream is
seeded from its coordinates (`hash2(cx, cz, seed, 99)`).

A square grid block's tile equals its key, since its centre at `kx * 60 + 39` falls in tile kx.
Some code relies on that and passes tile coordinates where a key is wanted (`truckBlock()` in
`src/journey.ts`, `plan.district(cx, cz)` in `src/city.ts`), which is exact only on the square
grid.

### Block sides and the face frame

A block's **sides** are numbered. On a four-sided grid-like block, 0 is north, 1 south, 2 west
and 3 east. Any other block numbers its sides in order round it (`src/citygraph.ts` CBlock).

A point along one side is given in the **face frame** (a, n). `a` is metres along the side from
the centre of the node it leaves. `n` is metres from the back of the pavement into the block, so a
negative n is on the pavement or in the street. `facePt` turns (a, n) into world metres and
`toFace` turns them back. A city file's doors, a cast entry's `side` and `a`, and `kerbDoors`'
`a, n` use this frame. A `KerbDoor` also carries its world position `x, z`.

Street furniture in a city file sits at metres along its street from the street's first node,
stored as that distance minus 9 (`src/cityfile.ts`).

### Road maps

A country road has its own frame, (s, n) (docs/long-day-cities.md, "Road maps"). `s` is metres
from the end of gate a's street to the end of gate b's, and `n` is the offset to the right looking
from a to b. A drive from the b end turns s into `length - s` and n into -n. `RoadGeo.point(s, n)`
puts a road point into the current city's world metres (`src/country.ts`). A visit's drive events
(`driveOut.add[].at`) are metres along the drive in the direction it is driven.

### The pop-up city's frames

Storybrook builds each block inside the tile's frame stack. A recipe's `rect` is in the recipe's
frame, and its world position is `CONTENTS.ox` plus `rect` plus the sum of `PLACED.frames`
offsets (`src/citypopup.ts`). The block frame is never turned, so the pop-up code ignores the
frames' `rot`. Panel slots are keyed by the world middle of the block in decimetres.

## Which input takes which

| Input | Frame |
| --- | --- |
| A stop's `at` and a cast entry's `at` (`src/visits.ts`) | A site name, or a block key `"bx,bz"` |
| A cast entry's `side`, `a` | Side index, metres along it |
| A cast car's `at` and `from` | A junction name, or a node key `"ix,iz"` |
| A cast car's `before` | Metres short of `at` along the street from `from` |
| `arriveBy` | A road id such as `r73` |
| `driveOut.add[].at` | Metres along the drive |
| Run spec `at=<s>` (`tools/run/spec.ts`) | Seconds into the journey, not a place |
| `view=block:kx,kz` | A block key; the camera circles its centroid |
| `view=at:x,z` | Journey metres |
| `view=at:x,z,h[,d]` | Journey metres, h a heading in radians, d metres out |
| `jam=x,z,h` | Journey metres and a heading in radians |
| `view=eye:x,y,z,tx,ty,tz;...` | Raw scene metres, without `worldOffset()` |
| `focus=block:bx,bz` | A block key |
| `focus=x,z` | Journey metres |
| `make view VIEW=...` camera keys (`tools/view/spec.ts`) | Relative to the subject, in its own frame |

## What the tools print

| Output | Frame |
| --- | --- |
| `make redoor` | File index i, then the block key in brackets |
| `test/doors.ts` | Block key, side index, door `a` in metres |
| `make clearstops` | Street id and furniture position (metres along, minus 9) |
| A city file's block line | `at` in world metres, `k` the block key |
| `tools/mapsvg.ts` maps | World metres, one unit a metre |
| `make citymap` | An image; no coordinates |

## Traps

1. **The pop-up town lies folded.** Storybrook's panels stand up only as the truck comes near, so
   a camera on a block with no truck close by sees flat green panels and streets, whichever frame
   it was given. Film a pop-up block from a stop there: a visit with a `drop` at the block, then
   `stop=0` and `view=block:kx,kz`.
2. **`at:` has two meanings.** In a run spec's view, `at:x,z` is journey metres. In a visit's stop,
   `at` is a block key or a site name. The run spec's bare `at=` is seconds.
3. **The third number of `view=at:` is a heading in radians.** `at:x,z,30` puts the camera 16 m
   out at heading 30 rad. It does not set a 30 m radius.
4. **A block's label point is not its centre.** `at` on a block line is any point inside the
   block, and it is moved off the centroid when the centroid falls outside the block
   (`src/cityfile.ts` insidePoint). Use `B.cx, B.cz` for the centre.
