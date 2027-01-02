# Long Day's cities

Long Day plays a fixed catalogue of 35 cities, joined by a fixed world graph of country roads.
Every city and every road is data in the repo, written once by a drafting tool and edited by hand
from then on, and the scene draws what that data says. A journey's seed chooses only the order in
which the truck visits the cities and the dressing it sees in each: the traffic, the crowd, the
vignettes, the weather.

Three ideas carry the rest of this document. A city is two files, its **city file** (the layout)
and its **contents file** (everything that stands on the layout), described under "The city file"
and "City contents". The cities are joined by **roads**, each with a map of its own, described
under "The world graph" and "Road maps". And each city of a journey is a **visit**, which the
**visit planner** chooses, described under "Visits".

## Parts

These are the parts, and the rest of this document uses these names for them.

1. A **city file** holds one city's layout: its streets, junctions, gates and blocks, with the
   street furniture, signal poles, stop signs and front doors placed on them.
2. A **contents file** lists everything else that stands on a city's layout as **recipes**: its
   lots, buildings, sites, trees, streetlights and the countryside ring around the town.
3. The **catalogue** is the list of cities, by id, in the **world file**, `src/world.ts`.
4. The **world graph** joins the cities with country roads. Its roads are listed in
   `src/world-roads.ts`.
5. A **road map** holds one country road: its shape, its land, its set pieces and everything
   beside it. The road maps live in `src_world/roads/`.
6. A **visit** is everything that sets up one city of a journey beyond its files: which city, the
   road the truck arrives by, and the seeds for what happens there.
7. The **visit planner** (`src/visits.ts`) chooses each visit from the journey seed.
8. The **drafting tools** in `tools/` run the old generators offline to write a first draft of a
   city, the world graph or a road map. The generators are not part of the scene.
9. The **maps** are layered SVG views of each city and each road, for reading and marking up.

## Why the cities are fixed

The cities are fixed because variety in street layout is barely noticeable on the board, while
variety in building style, vignettes, vehicles and colours is. A generator that must be correct
for every seed spends most of its complexity on layouts nobody tells apart, and fixing one city's
defect means changing code every other city shares. A finite catalogue can be tested city by city
and fixed by hand, one file at a time.

Three alternatives lost.

1. Curating known-good seeds kept the generator in the scene, and any change to the generator
   moved every curated city.
2. Baking each city's meshes is far too large. A city chunk was measured at 4,900
   to 7,900 triangles on average, so a city of 576 chunks holds 3 to 4.5 million triangles, which
   at an estimated 50 to 100 bytes a triangle is 150 to 450 MB per city before compression. Baked
   meshes would also freeze the season, weather and dressing that change from visit to visit.
3. Listing a city's contents as objects in its city file held every city's recipes in memory at
   once (706 MB of heap after the start). The cities are packed instead, as "How the scene
   carries the cities" describes.

## The catalogue

The catalogue holds 35 cities: four coastal and four metro ones, five for each of the other real styles (desert, brick,
mainstreet and port), one whimsy town, and six towns of a style of their own. Overpost, the one flown town, took the
fifth coastal town's place on its roads. Ravensgate,
the one Victorian town, took the fifth whimsy town's place on its roads. Inkwell, the one
sketch town, took Tumbledown Tuft's, Storybrook, the one pop-up town, took Wumbleton's, and
Futura, the one fair town, took Higgle-on-the-Wobble's. Otherwise, the one surreal town, took the fifth metro
town's place on its roads. The visit planner treats
every city alike, whatever its style. A city's id is `<style>-<slug>`, where the slug is
its name in lower-case kebab form, so "Golden Hollow" is `coastal-golden-hollow`.
A city is in the catalogue once its folder is in `src_world/city-<style>/` and `src/world.ts` lists its id.
The visit planner picks from the list by position, so a new city goes at the end of it.

A city's file decides whether it has a freeway, and each style keeps a mix of cities with and
without one. It also decides whether the city is a hill town, and "Hill towns" lists the ones that
are. A city's size is whatever its file lays out. The `cityMinutes` setting changes only the time
the truck spends in a city, through the number of jobs and the length of its route.

## Files and folders

The scene's code and the world's data live in two trees. `src/` holds the code the scene runs,
including each style's folder, `src/city-<style>/`. `src_world/` holds what the packer packs
and nothing else: each style has a folder there too, `src_world/city-<style>/`, with a folder of
its own for each of its cities, the road maps are in `src_world/roads/`, and the 2D art's
paintings are in `src_world/art/`. Every file's name
starts with what it belongs to: the city's slug for a city's files, the style's id for the
style's.

```
src/
  world.ts                               the catalogue
  world-roads.ts                         the world graph's roads and the world map's layout
  city-metro/
    metro-style.ts                       the metro style
    midtown-look.ts                      Midtown's own colours, and its recipes' fields
    midtown-dress.ts                     what its drawing needs as code ("A city's own dressing")
  city-whimsy/
    whimsy-style.ts                      the whimsy style
    whimsy-theme.ts                      its per-frame work: the works' machinery, the cartoon trucks
    whimsy-city.ts                       its landmark, trades, names, freight and traffic
    whimsy-vignettes.ts                  its own street vignettes
    whimsy-buildings-town.ts             the town's buildings, trees and lamps
    whimsy-landmark-knitting-works.ts    the knitting works
    whimsy-landmark-flummox.ts           the Flummox asleep in the Kite Meadow
    whimsy-trades.ts                     the emblems over its trades' doors
    whimsy-street.ts                     its signals, street furniture, scarf, balloon and paving
  city-sketch/
    sketch-style.ts                      the sketch style
    sketch-theme.ts                      its per-frame work: the press, the pencil pass, the inked trucks
    sketch-city.ts                       its landmark, trades, names, freight and traffic
    sketch-build.ts                      its builder hooks in place of the shared builders' pieces
    sketch-vignettes.ts                  its own street vignettes
    sketch-buildings-town.ts             the town's buildings, trees and the pen they are drawn with
    sketch-landmark-printing-works.ts    the printing works
    sketch-trades.ts                     the emblems over its trades' doors
    sketch-street.ts                     its street lines, lamps, signals and street furniture
    sketch-vehicles.ts                   its traffic
    sketch-truck.ts                      the truck as it draws it
    sketch-sky.ts                        its skyline, sun, moon and clouds
  city-popup/
    popup-style.ts                       the pop-up style
    popup-theme.ts                       its per-frame work: the panels, the card trucks, the paper sky
    popup-city.ts                        its landmark, trades, names, freight and traffic
    popup-build.ts                       its builder hooks in place of the shared builders' pieces
    popup-blocks.ts                      how far each block has opened and each extra's tab, stepped with the clock
    popup-cards.ts                       the fold mechanisms and the card material that folds them on the GPU
    popup-kit.ts                         the card shapes its buildings are made of
    popup-craft.ts                       the paper's dyed cut edges and grain
    popup-print.ts                       the atlas of tiles printed on its cards
    popup-collage.ts                     the collage kit and every building
    popup-buildings-town.ts              each block's panel and the layout of its buildings
    popup-street.ts                      its street paper, lollipop trees, lolly-stick lamps and signals, and its sky
    popup-backdrop.ts                    its tunnel-book horizon and sugar-paper fog
    popup-landmark-box-works.ts          the box works
    popup-vehicles.ts                    its traffic
    popup-figures.ts                     its people, dogs and crew as paper dolls
    popup-vignettes.ts                   its own street vignettes
    popup-truck.ts                       the truck as it folds it
    popup-crayon.ts                      the crayon line and the child's capitals
    popup-road.ts                        the collage on the road in
  city-fair/
    fair-style.ts                        the fair style
    fair-city.ts                         its landmark, trades, names, freight and traffic
    fair-buildings-town.ts               its buildings, lamps and trees
    fair-street.ts                       its signals and pavement furniture
    fair-landmark-fairground.ts          the fairground, its landmark
    fair-vehicles.ts                     its traffic, the concept cars
    fair-figures.ts                      its people's dress
    fair-vignettes.ts                    its own street vignettes
    fair-theme.ts                        the atomic truck's reach, and its night
    fair-searchlights.ts                 the searchlights over the fair
  city-scifi/                            Overpost's ("Overpost, the flown town" lists what each file holds)
  city-surreal/                          Otherwise's ("Otherwise, the surreal town")
src_world/
  designs/
    themes/                              what the themed cities draw (building-tables.md, "Where things are")
      whimsy-build.ts                    a theme's builder hooks in place of the shared builders' pieces
      whimsy-buildings-town.ts           the rest of what src/city-whimsy/whimsy-buildings-town.ts draws, as data
  roads/road-r12.ts                      a road map
  art/attsigns.ts                        a painting of the 2D art: the attraction signs
  art/panel-metro-midtown.ts             Midtown's painted panel
  city-metro/
    midtown/
      midtown.ts                         a city file
      midtown-contents.ts                its contents file
  city-whimsy/
    fizzlebury/
      fizzlebury.ts
      fizzlebury-contents.ts
  city-fair/
    futura/
      futura.ts
      futura-contents.ts
```

A city file is `<slug>.ts` and its contents file `<slug>-contents.ts`. An asset for one city alone
is `<slug>-<asset type>-<asset name>.ts` in its style's folder in `src/`, and an asset a style
shares is `<style>-<asset type>-<asset name>.ts` in the same folder. The asset type is a word such as
`vehicle`, `vignette`, `landmark` or `buildings`. A style's own definition is `<style>-style.ts`,
and `src/styles.ts` holds the shared `CityStyle` type and the list of the thirteen styles. Assets every
style uses, such as `cars.ts` and `boats.ts`, sit in `src/` itself.

Every file exports a uniquely named constant, such as `CITY_METRO_MIDTOWN` or
`CONTENTS_METRO_MIDTOWN`, because the flattener (`scripts/flatten.ts`) joins every module
into one scope and accepts no default imports.

## The city file

A city file holds a city's layout explicitly, so no code change can move it. Its type is
`CityFile` in `src/cityfile.ts`, which also reads it into the city's street graph.

```ts
export const CITY_METRO_NEW_HARBOR_CITY: CityFile = {
  format: 1, id: "metro-new-harbor-city", name: "New Harbor City", style: "metro", key: 1620757656,
  layout: "warp", outline: { scale: 1 },
  sea: null,
  freeway: { gate: { ix: 12, iz: -7, dir: 0 }, merge: true, exit: "slip" },
  nodes: [
    { id: 0, x: 249, z: -711, k: [4, -12], control: "none" },
    { id: 1, x: 309, z: -711, k: [5, -12], poles: [[0, 318.5, -703.4, 1.5708, 9.5], /* ... */] },
  ],
  streets: [
    { id: 0, a: 0, b: 1, name: "37th St", furniture: [["trash", "r", 18.97], ["mailbox", "l", 22.59], /* ... */] },
  ],
  gates: [/* the way in first, then the ways out */],
  blocks: [
    { at: [279, -681], k: [4, -12], district: "residential", facility: "residence",
      doors: [{ side: 0, a: 30.41, n: 1, frame: 4166792, panel: 2068362, half: 0.85, h: 2.35, look: 4 }, /* ... */] },
  ],
};
```

The file holds these parts.

1. **Nodes** are the junctions, each with its place (and in a hill town its height), its control
   (signals unless it says `stop` or `none`), its signal poles, its stop signs' posts and the
   moves through it a tractor-trailer never takes (`noTractor`). Each move is a street in and a
   street out, as "Tractor-trailers' turns" describes.
2. **Streets** join two nodes. A street may be named, curved, one-way, part of a roundabout's
   ring, tagged as carrying an elevated line, a cable car or the freeway, or lie outside the town.
   Its `furniture` lists its hydrants, bins, benches, mailboxes, newspaper boxes, meters, shelters
   and bike racks, each with its side and its distance along the street.
3. **Gates** are where country roads meet the town: the way in first, then the ways out, each the
   outer end of a street. A gate the sea closed is `null`.
4. **Blocks** carry their district, their facility, whether they are water or a park, and their
   facility's front doors, at most one a side. A hand-shaped block may list its own `lots`. In a hill
   town, `field: true` gives a block whose junctions share one height the height field's ground in place
   of a level one, as a creek's banks need.
5. A format-2 file's **field** is the height field of its sloped blocks: a
   grid of heights 2 m apart, packed as letters (`CityFileField` in `src/cityfile.ts`).
6. The town's **sea**, if it has one, gives its side and its shore's depth every 5 m, and its
   **freeway**, if it has one, gives the gate it runs out along, whether the truck comes in on it,
   the kind of exit and, in an organic town, its curve.
7. A street that crosses the plain between two quarters of Otherwise has a **marvel**, the id of the wonder on it
   (`src/city-surreal/marvels.ts`), as "Otherwise, the surreal town" describes. The tag `service` marks a road for
   tractor-trailers.
8. A flown town's **flown** gives the height of its lanes, the steepest its ships climb, each block's deck, its tubes and
   what hangs over its streets, as "Overpost, the flown town" describes.

The file follows these conventions.

1. Nodes and streets carry integer ids that are never renumbered. A new street takes the next
   unused id.
2. Blocks are found from the streets when the file is read (`CityGraph.findBlocks`). A block's
   properties attach to a label point, `at`, inside it, so moving streets does not misattach them.
   Reading fails when a block holds no label point or more than one.
3. Coordinates are world metres, rounded to 1 cm.
4. A curved street stores `bend`: how far its middle lies to the left of the line from its first
   node to its second, driving that way, in metres.
5. Each node and block carries `k`, its hash key, and the city carries `key`, the seed it was
   drafted from. The key still seeds what the scene derives from the layout, such as the signals'
   timing and the colours of the fields round the town.
6. Each file carries `format: 1`, or `format: 2` for a hill town, as "Hill towns" describes.

Some geometry follows from the layout and is never listed: road markings, crosswalks and kerbs
from the streets, the freeway's, elevated lines' and cable cars' structures from the street tags
and the freeway's curve, and the sea's surface from the sea data. Editing a street moves them with
it.

## Overhead pieces

A recipe that hangs something over a street, such as a deck, a gateway or a tree's crown, says so
with `overhead` (`src/decor.ts`) as it draws. Without that call the camera's map takes the piece for a
wall down to the ground.

```ts
s.span(-30, 6.4, -4, 30, 7.5, 4, GREEN);   // the deck, in the solid batch
overhead(-30, -7, 30, 7);                  // its footprint in the recipe's frame, with its posts
```

1. The four numbers are the footprint's corners, in the frame the recipe draws in. The underside and
   the top are read off the triangles the recipe draws there in its solid batch. A triangle hangs when
   its lowest point is `HANG_MIN_Y` or more over the ground, and stands on the ground otherwise.
2. A fifth argument, `true`, marks a piece that is seen through, such as bunting or cables. It is left
   out of the map.
3. The camera's map (`src/occlusion.ts`) keeps what hangs apart from what stands, with its underside and
   its top in each 2 m cell. The map ignores any triangle over 80 m long in x or z, so a long deck is
   drawn in shorter pieces.
4. The director (`src/director.ts`) does not start its high camera or side tracking where a piece would
   hide the truck on the streets just ahead (`hungAhead`). When the truck comes to such a piece during
   one of those shots, the camera eases to the chase shot before it gets there. The cameras that ride
   under a piece stay `HANG_CLEAR` below it.
5. Side tracking looks in from beyond a deck's posts. A post counts where it stands in the footprint and
   something hangs over it, such as the beam it holds up.
6. A piece is known while the chunk that draws it is loaded. A deck along several blocks is one recipe a
   block, so that each stretch is loaded with its own street.

`test/overhead.ts` checks the map.

## City contents

A contents file lists everything that stands on a city's layout as recipes, and the scene draws
each recipe as listed and decides nothing for itself. Any item can be moved, changed or deleted
by hand, and a new one added.

A **recipe** is an item's kind, its frame, its kind's fields and, optionally, a seed of its own.
The kind names the drawer that draws it (`DRAW` in `src/contents.ts`). The frame is the world
origin and heading the item is drawn in; an item drawn in its tile's own frame leaves it out. The
fields are the choices that make the item look as it does, such as a building's footprint, floors,
wall colour, facade tiles and awning. The seed draws the fine detail no field names, such as a
rooftop unit's place or a window's light. A recipe's seed is a hash of the recipe itself unless it
carries its own (`s`), so an edit to one recipe changes no other recipe's detail. The whimsy
city's kinds (`whimsyLot`, `whimsyGarden`, `whimsyTower`) are hashed under their old names, which
began with `story`, so the rename left their detail as it was (`seedOf` in `src/contents.ts`).

The contents are listed under what owns them.

1. A **block** owns its lots, buildings, sites, paving, trees, sheds, fences, planters and
   container stacks. A site (a dock, rental lot, stand, garage, the plaza, the town square or the
   knitting works) is one coarse recipe whose fields are its layout, with its trees as recipes of
   their own. An industrial block's warehouse and yard are one recipe too.
2. A **street** owns its streetlights and street trees. Each of its items also names the tile that
   draws it, since a street's part can draw one just past its tile's edge.
3. The **outskirts** own the countryside ring's trees and rocks.

A contents file stores each recipe as a row: its kind, its frame or 0, its tile or 0, then its
kind's fields in the order `FIELDS` in `src/contents.ts` gives them, with a trailing `{ s }` when it
carries a seed. As objects with their field names, the recipes made the files twice the size and
the type checker ran out of memory.

```ts
export const CONTENTS_METRO_NEW_HARBOR_CITY: CityFileContents = {
  blocks: {
    0: [
      ["asphalt", [240, -720, 0], 0],
      ["paving", [240, -720, 0], 0, [18, 18, 60, 60], "grass"],
    ],
  },
  streets: { /* by street id */ },
  outskirts: [ /* ... */ ],
};
```

The scene carries the contents packed, as "How the scene carries the cities" describes. The
contents files are left out of the type checker, which they took to 4.5 GB; the packer and
`test/catalogue.ts` read every one.

A building edited by hand may need its block's doors edited to match, and `test/doors.ts` reports
a door left on no wall. The rules that once placed the contents are in `tools/ruleblocks.ts`:
lot cutting, infill fitting and the grid builders' splits. The scene never runs them, because every
catalogue city's file lists its contents. The drafting tools import them, which installs them in
`RULES` in `src/city.ts`, and they draw through `place()` in `src/contents.ts`, which records each
recipe as it draws it.

### A city's own dressing

A city can have a look, recipes, movers, landmarks and painted panels that no other city has.
`OWN_CITIES` in `src/citylooks.ts` lists the cities that have a place for them. A dressing changes what a city looks like and leaves its layout, districts, sites, routes
and traffic as its style and its city file make them, and a city whose dressing is empty is drawn
exactly as its style draws it.

Each city has files of its own, so two cities are dressed without touching the same file. Their
top-level names start with the city's prefix, which `OWN_CITIES` in `src/citylooks.ts` gives:

| File | What it holds |
| --- | --- |
| `src/city-<style>/<slug>-look.ts` | It holds the colours, weather and trees laid over the style (`CityLook` in `src/styles.ts`), and the fields of the city's own recipe kinds. The journey reads it, so it draws nothing. |
| `src/city-<style>/<slug>-dress.ts` | It holds what the dressing needs as code: its movers' poses, and what its tiles call most often. |
| `src_world/designs/dress/<city id>.ts` | It holds everything else that draws, as one constant `<PREFIX>_DRESS` (`CityDress` in `src/citydress.ts`). It is a design, so the scene draws it from a table ([building-tables.md](building-tables.md)). |
| `tools/dress/<city id>.ts` | It is the script that places the recipes. |
| `src_world/art/panel-<city id>.ts` | It paints the city's cell of the facade atlas. |

**The dressing script.** `make dress CITY=<id>` writes the city file and the contents file from the
stock ones, which are the files at the commit `DRESS_STOCK` in `tools/dress/kit.ts`. It starts from
them every time, so running a script again gives the same files. It first repaints the stock recipes:
a colour or a facade tile that came from one of the style's lists becomes the entry at the same place
in the city's own list. The script then adds recipes through the `Dresser`, whose helpers find
pavement spots, strips behind a pavement, pairs of posts across a street and flat roofs, all clear of
the crews' work areas, doors, driveways and whatever stands there. The helpers give no place in a tile
that already holds `DK_CAP` triangles. The contents files of these cities are the script's output, so
a change goes into the script.

**Trim.** `CityDress.trim` draws more on every stock piece of a kind, such as a cupola on every barn.
It runs when the chunk is built and is told the piece's walls, their height and the side that faces
the street, so it needs no recipes. A chunk takes `TRIM_MAX` triangles of it and none past `TRIM_FULL`
(`src/contents.ts`). `CityDress.lamp` draws the city's own streetlight where each of the usual ones
stands.

**Buildings.** `CityDress.building` draws a city's houses, shops and hill houses in place of the stock
walls and roofs, for a town whose houses have a shape of their own. The stock porch, stoop and lot
around them stay, and the front door belongs where the stock one is, since the crews go to it.

**A lit backdrop.** What `CityDress.backdrop` draws into `BackdropKit.glow` is light added to the
skyline, seen after dark only, such as the windows of a far village. It costs one draw call at night.

**Movers.** `src/citymovers.ts` draws everything a city has that moves and is not traffic: cable
cars, wheels, birds, beams of light. A pose is a function of the journey time, so a visit can be
shown from any moment. All of a city's solid movers are one draw call and its beams a second.
A beam (`moverBeam`) is one flat sheet, turned about its length to face the camera, which fades to nothing
at its sides and its end. Every lighthouse has the same light (`lighthouseLight`): two opposite beams that
turn once in 13 s, and a glow round the lantern that swells as a beam swings past the camera.

**Landmarks.** `CityDress.marks` are tall things seen over the roofs from far off. They are the only
drawing of the thing, they fade into the haze at `markReach` instead of at the streets' fogged edge,
and they cost two draw calls for a whole city, one for the bodies and one for the lights.

**Painted panels.** The facade atlas has a cell of 256 by 152 pixels for each of these cities, which
can also be read as four frames of 128 by 76. `panelTile` in `src/facadetiles.ts` gives the facade
tile that shows the cell still, lit after dark, or as a video of its four frames.

**Smoke, mist and the sea.** `CityDress.smoke` lists sources of smoke, steam or spray, of which the
eight nearest are drawn (`src/stacksmoke.ts`). `CityLook.mist` gives the least fog at an hour. `CityLook.glow` gives the least
that the windows, the lamps and the lit art are on, so a city can light up before sunset.
`CityDress.sea` gives a port's ship and lighthouse a shape, a place or colours of their own.

**What hides what.** A piece of a chunk, such as its signs or its lamps, that stands wholly behind
buildings is not drawn (`src/chunkcull.ts`).
Only a box walled by `facadeBox`, or one that a kit walls itself and puts down with `sbHides`
(`src/streetblocks.ts`), hides anything, and only one that starts within `MASS_FOOT` of the
ground or stands on another such box (`solidMass` in `src/placed.ts`). It is taken as solid from the
ground to the top of its walls. Four rules keep that true:

1. Wall a piece with `facadeBox`, or put it down with `sbHides`, only where it is solid. An arch, a passage, a gateway's legs or a
   covered bridge is drawn with `box`, `span` or `wall`, and hides nothing.
2. Roofs, trim, signs and fronts may be any shape. They never hide a chunk, and as they are part of
   their chunk's triangles they count towards what shows.
3. Anything that a shader moves stays within `CHUNK_SLACK` (0.6 m) of where it was built. Whatever
   travels further is a mover.
4. Landmarks, movers, smoke and the backdrop are not in chunks, so they are always drawn.

**Garages.** Every city draws its parking garages alike (`src/garage.ts`). A garage with its cars is the
dearest chunk of a modern city, so a city's own pieces there are few: a picture on the stair tower, or
planting on the parapets.

**New Harbor City** is a city of glass and gardens, with green roofs and plain, pale walls. Its houses, shops and offices
come from the history of its streets (`docs/histories/new-harbor-city.md`), and `tools/streetleaves.ts` hangs them (`nhcSign`): planted
awnings with a lit edge over shop windows, flower lanterns along arcades, upright signs, a lamp by some front doors and a
line of light under some newer roofs. Pictures fill side walls that look over a lower roof (`nhcMural`). Its streetlights are stalks with bells of flowers. Its parks' huts have a planted awning all round and a green
roof, and its garages have planting along the roof. Its works and warehouses are the stock ones in
the city's colours.

Eight great Halos stand on the open ground past the ends of streets round the edge of town (`nhcGreat`). Each is a ring
45 m across and 4 m deep on a planted plinth, square to its street, with a butterfly, a flower, a dragonfly or a
koi of thick coloured glass in it, and it shines after dark. The truck's own camera shows the whole ring from about
300 m off, and nearer than that the frame cuts off its top. The dressing script lists the ends (`ENDS`): of 40
visits by day, 35 drove towards at least one. Those on the north side stand 3 m higher, since the elevated railway runs
in front of them.

Three small Halos, 22 m across, stand astride streets above every camera. The script puts them where the truck most
often has one ahead of it at a distance that shows the whole ring, and never in front of a great one. Planted
arches are few and far apart, and each frames a park's gate or a main street. Gondolas run over the pavements on two
lines, and butterflies fly at the arches and the small Halos. Each park has a small glasshouse or a glass tree, and a few of
the busiest junctions have a water lily, except in snow. The backdrop is open water with low green islands.

Twelve painted pictures of flowers, birds, butterflies and fish hang singly (`nhcPic`): in one window of some
shops, on one shut door of a dock, and on a garage's stair tower. A few glass cases on the busiest pavements
hold two each. `tools/dress/metro-new-harbor-city.ts` hangs them all, so that no two alike are within its
`APART` of each other, and a place with no picture left to it stays plain.

The city lights up before sunset (`CityLook.glow`): its pictures, lamps and windows come on from 17:48 and are
nearly full by 19:15. `make dress` stops when one of its pieces would stand in a road, in a building or off
open ground, when an arch or a Halo would stand under a raised deck, or when a great Halo would stand on a block, a
street, a road out of town or the freeway.

**Puget Point** is a forest that people built among. Firs up to 32 m tall take the places of about half
of its trees, and here and there one carries a lantern, a spiral of lights or a tree house. A young fir
with a bare trunk stands in for a low conifer on a pavement, which would hide the street from a camera
beside the truck. The pavements' big firs have bare trunks to 7.5 m for the same reason. The other trees
are the usual ones. Its houses, shops and offices are built from its history (`docs/histories/puget-point.md`, and
"Streets with a history"): cabins, cottages, stump shops, domes, tree houses and turf-roofed offices of bare wood
under moss. The Clearing, a quarter west of the middle about Folsom Avenue, has tarred and painted boards.
`tools/streetledges.ts` hangs the signs (`pugFront`): slabs of log, signs on bent branches and lanterns on twigs. The plain workshops, docks and
warehouses have log footings, moss and bark, chosen so that two side by side differ. Under snow its moss roofs and the hills round it turn white. Its windows and lamps come on
from 17.5 and are fully lit by 19.3 (`glow` in its look).

Everything else is rare, so that each piece is an event. The dressing script keeps each kind well apart
from its like (`pugApart` in `tools/dress/port-puget-point.ts`): the log gateways, rope bridges and log
flumes over the streets, the carvings on the pavements, the log decks and the small lookouts. Its painted
pictures (`pugArt`, from the sheet of twelve in `src_world/art/panel-port-puget-point.ts`) stand at most one
to a building, on some works, warehouses and docks, and none shows twice in a view. Houses and shops have
none. Its carvings are plain chainsaw carvings of single bears, salmon and owls; the town has no totem
poles and no other Native designs.

Eight great carvings about 35 m tall stand past the ends of streets round the town (`pugGreat`): three bears,
each with a salmon across its paws, three owls on logs and two leaping salmon. Each stands on a stump, centred on
its street and facing back down it, at the town's edge or in a park that ends the street. After dark, warm
light from below picks out the side that faces the street, and an owl's irises shine. The truck's own camera
shows one best from 200 to 400 m off, and nearer than that the frame cuts off its top. The dressing script lists the
streets (`GREATS`), and of 40 visits, 35 drove towards at least one. The script drops the trees between a
carving and the end of its street, and puts no gateway, bridge or flume straight in front of it over the last 300 m. The bears on the pavements
and the gateways are the same bear drawn with fewer facets.

Four stretches of street have a mix of pieces of their own (`pugArea` in the same script): Timber Street on
Spruce Avenue, the sawmill, the log yard on 12th Street and the fir walk on 7th Street. Its other landmarks are
the Great Gate, a fire lookout and four sawmill burners, each where the truck most often drives towards it
with nothing between. Its backdrop is three ridges of firs with mist between them, dotted with cabin lights, and
two lit firs 130 m tall stand over it to the east and the west. `make dress` stops when a great carving would
stand in the sea, a street, a road out of town, the freeway, a building or the truck's way.

**What a glance shows.** `make glance CITY=<id>` renders 24 moments spread over visits from several
seeds, by day, at dusk and at night, into `build/glance/<id>/sheet.png`. It counts three times as many
moments, and prints the share that show something of the city's own large enough to read, the kinds
that carry them, and the peak triangles and draw calls beside the city's saved baseline. Each visit
is played through tick by tick between its moments, so a moment has the camera, the shot and the counts
that playing the visit has there. The share is for information and no city is held to one: a
town's sheet is judged by eye, as a place with a few strong things and calm between them.

#### Metropolis Heights

Metropolis Heights is a district of brownstones under water tanks, with a Chinatown along 42nd Street
that its signs call Lantern Street. `src_world/designs/dress/metro-metropolis-heights.ts` draws all of it. The
shops and street names on its signs are invented.

1. **Pictures** are few, and each says something about its building. 24 small paintings share the city's
   cell of the facade atlas, and `MheWall.pic` puts up one at a time for two triangles. Twelve are trades'
   signs, six are what a family keeps in its front window, and six are for painted walls (`mheMural`).
2. **Buildings** come from the history of its streets ("Streets with a history"). Lantern Street's own types are in
   `src_world/designs/lantern/shops.ts`, and the workshops, the shops in old houses and the avenue flats are in `src_world/designs/metro/uptown.ts`.
   `tools/streetsigns.ts` then hangs three things on them: signs, awnings and flower boxes (`mheSign`), water tanks on
   the roofs (`mheCask`), and large pictures on side walls that stand clear of a lower neighbour (`mheMural`). In
   Lantern Street's quarter the awnings are jade tiles with paper lanterns under them.
3. **Three grand halls** each fill a block in the centre (`mheHall`). Lantern Hall, in Lantern Street's quarter, is
   red timber under jade tiles, with a five-storey tower over its great roof. Tank Row Market is a
   brick hall of tall arches that carries five water tanks, and the largest says MARKET in lights. The Flower
   Market is iron and glass under a dome that glows after dark. A hall's tile draws its ground floor, and the rest
   is a landmark (`mheHallTop`), so it shows over the roofs. The dressing script has the visits that drive past
   each one. No street tree, gate, string or kite stands before a hall.
4. **Docks, warehouses and garages** are the stock ones in plain brick. A dock has its trade on a board and on
   one shut door, and a tall wall may have one large picture high up. A garage has one picture, on its
   stair tower.
5. **Streets** have gas lanterns with flowers, a brick rose in each four-way junction
   (`mheRose`) and market stalls in the parks and squares (`mheStall`). Timber gates and lantern strings cross the
   streets of the quarter, and iron arches and strings of bulbs or kites cross the others (`mheGate`,
   `mheString`). The dressing script puts the gates where the truck most often has one ahead of it, and
   hangs a string only between two tall fronts with no tree near.
6. **Giant kites** fly beside the streets (`mheKite`), and paper lanterns rise over the timber gates.
7. **The skyline** is two lines of hazy hills and the low roofs of the town's far side (`CityDress.backdrop`).

The peaks also cover 20 more moments of each visit, spread over the time the truck is outside the town
and near it, and the 10 s after it comes in. A visit's heaviest frames are there, with a whole side of
the town in view. These moments count for the peaks alone, and the sheet's last picture is the heaviest
moment of all.

The limits at the edge are higher than in town. A moment is at the edge while the truck is outside the
town or in its arrival or departure shot, and a stretch of moments over the town's triangle limit that
begins there counts as the edge's to its end. A short peak in town may also pass the town's limit. The
limits in town are in `tools/framelimits.ts` and the edge's are `GL_EDGE_TRIS` and after in `tools/glance.ts`, and the tool prints `OVER BUDGET` for
each one passed. The moments in town are too far apart to time a short peak, so the tool lists those.

#### Palm Vista

Palm Vista is a holiday resort of the 1950s: low pastel houses under swooping white roofs, palms, pools and a
big sky. Most of its walls are plain paint, so that its landmarks stand out.

1. **Buildings** come from the city's history ("Streets with a history"). `src_world/designs/oasis/houses.ts` draws its houses and
   flats, `src_world/designs/oasis/shops.ts` its shops, motels and works, and `src_world/designs/oasis/towers.ts` its hotels and offices, from
   the desert parts in `src_world/designs/oasis/oasis.ts`: bent roof plates, arches, pierced blocks, stone piers and desert plants. The
   edges of many roofs shine after dark in the colour they have by day. `tools/streetpalms.ts` hangs the stars, neon words,
   posters, globe lamps, lit lines and upright signs on the fronts (`pviFront`), clear of the doors that deliveries use.
   A dock has a striped curtain on one of its shut doors. Two warehouses in five have a window into a pool on the wall
   beside their front.
2. **Pictures** are the city's cell of the facade atlas (`src_world/art/panel-desert-palm-vista.ts`): the
   window into a pool in its first frame, and six posters in the other three. They shine after dark. One
   hangs beside the stair door on each garage's roof, where a truck stops.
3. **Recipes** are the palms that stand for all the stock trees, and a few each of pools with a deck and
   loungers, parasols, tall signs, and giant holiday things on roofs (`PVI_GIANTS` in
   `src_world/designs/dress/desert-palm-vista.ts`). The dressing script holds the distances that keep them apart.
   The undersides of the palms' leaves shine after dark, which makes them look lit from below.
4. **Landmarks** (`PVI_TALL` and `PVI_TOWER` in `src/city-desert/palm-vista-look.ts`) are the Oasis
   hotel and eleven giant things on low plinths. Each stands just behind a pavement, where the truck
   has it ahead for longest on its usual routes. The dressing script reads the same lists to clear their
   ground.
5. **Movers** are the Skyride's cabins, which go out and back over one street (`PVI_SKY`), a diver and
   a rubber flamingo at each pool, the glints on the water, and the hotel's searchlights. The glints
   are a mover because a lamp batch in a pool's chunk would cost it a draw call.

#### Red Rock's dressing

Red Rock is a canyon town built among red rock, and the rock is its light after dark. Its drawing is in
`src_world/designs/dress/desert-red-rock.ts` and its places are in `tools/dress/desert-red-rock.ts`.

1. **The landmarks** are the five buttes of the plan, the arch over Arch St, and 21 balanced rocks in the
   yards between the streets and just outside the edge roads. They are marks (`RRK_BUTTES`, `RRK_ARCH`,
   `RRK_SPIRES`), so each is seen over the roofs from across the town. The dressing script says how the
   balanced rocks' places were chosen from what the director's cameras see. The arch's opening is wide
   enough for the camera that glides past the truck (`rrkArch`), and no hoodoo
   stands behind the pavement near it. After dark a second skin a little proud of the rock
   lights up, brightest at its foot, as floodlights would light it.
2. **The streets** have hoodoos, junipers, sage, red boulders, trail signs and banners in place of the
   desert style's palms and grey rocks. Low stone walls carry lanterns and a line of light under the
   coping, and strings of lanterns cross the busy streets. Two walls of fins, the Narrows, stand along
   Canyon Road at its crest. Fins and hoodoos stand along the rim roads and round each butte.
3. **The buildings** come from the city's history ("Streets with a history"). `src_world/designs/rock/houses.ts` draws its houses and
   flats, `src_world/designs/rock/shops.ts` its shops, galleries and stone yards, and `src_world/designs/rock/towers.ts` its hotels, offices and halls,
   with a few shapes from `src_world/designs/rock/rock.ts`. The houses on the slopes are `hillHouse` recipes, which `rkhHouse` in
   `src_world/designs/rock/hill.ts` draws in one of eight kinds by their `design`. The dressing script gives each a kind and colours that its near
   neighbours do not have. Works keep the stock walls, with red stone at the corners as trim.
   A dock's pieces are a recipe in the dock's own frame (`rrkDock`),
   since a dock's chunk can be too full for trim. It paints bands of rock over the doors and a canyon
   (`rrkMural`) on the first unused door past each end of the doors that trucks use. Any door
   between those stays plain. A dock whose every door is used has a trail sign's picture
   on one of them. One picture hangs on the shop's wall beside a shallow dock, and one on each end wall.
4. **What hangs on them** (`rrkFront`) is placed by `tools/streetledges.ts` where a wall has room: long signs of carved timber,
   signs with an emblem on a bracket, copper lanterns by front doors, and pictures of the canyon (`rrkPicture`), most of them in the
   Gallery. There are seven pictures, and they glow from dusk on (the look's `glow`). Trim hangs them on works too, and the
   dressing script on a works' side wall that shows to a street (`rrkPanel`). `rrkKind` gives neighbours there different ones.
5. **The skyline** is three rows of mesas. The nearest row, its spires and its arches have lit
   faces in the backdrop's `glow` batch (`BackdropKit`), which comes up with the night. The skyline fades
   in fog.
6. **The banners** wave in the mesh of the traffic signals' lamps. They stand only in tiles that have
   signals, since in any other tile that mesh would be a draw call more.
7. **The balloons** are three hot-air balloons, each rising and sinking over its own field
   (`RRK_FIELDS_AT`) and glowing after dark. They are the town's only movers.
8. **The land** is red round the town, by the look's `townGround` in the season's shade,
   in patches of two tones. It gives way in
   patches to the desert's own sand across the ring of countryside (`buildOutskirts`), so there is no
   line where the country road's land begins.

#### Dry Gulch's dressing

Dry Gulch is a silver-mining town of timber and iron. Its drawing is in `src_world/designs/dress/desert-dry-gulch.ts` and its places are in
`src/city-desert/dry-gulch-look.ts`.

1. **The buildings** come from the city's history ("Streets with a history"). `src_world/designs/silver/houses.ts` draws its houses and flats,
   `src_world/designs/silver/shops.ts` its shops, barns and mills, and `src_world/designs/silver/towers.ts` its hotels, offices and halls. The houses on the slopes
   are `hillHouse` recipes, which `svlHouse` in `src_world/designs/silver/hill.ts` draws in one of eight kinds by their `design`.
   `tools/dress/hillhouses.ts` gives each a kind and colours that its near neighbours do not have, here and in Red Rock.
2. **The landmarks** (`DGU_MARKS`) are three timber headframes, two mills that step up a slope and three water towers. They are marks, so each
   is seen over the roofs. `tools/dress/desert-dry-gulch.ts` clears the trees and gardens round them and stops if one is not on open ground.
3. **What hangs on the buildings** (`dguFront`) is placed by `tools/streetledges.ts`, as in Red Rock: painted boards and shingles with one of
   twelve emblems, and oil lanterns by front doors.
4. **The light** after dark is warm. The boards under covered walks and galleries shine as if lamps hung there.
5. **The land** is golden dust, and its trees are cottonwoods that turn gold in autumn.

#### Brickport's dressing

Brickport is a brickyards' town of patterned walls and gables. Its drawing is in `src_world/designs/dress/brick-brickport.ts` and its places are in
`src/city-brick/brickport-look.ts`.

1. **The buildings** come from the city's history ("Streets with a history"). `src_world/designs/clay/houses.ts` draws its houses and flats,
   `src_world/designs/clay/shops.ts` its shops, kilns and sheds, and `src_world/designs/clay/towers.ts` its warehouses, offices and halls. The houses on the slopes
   are `hillHouse` recipes, which `yclHouse` in `src_world/designs/clay/hill.ts` draws in one of eight kinds.
2. **The landmarks** (`BKP_MARKS`) are two bottle ovens, two water towers and the brick exchange's clock. `tools/dress/brick-brickport.ts` keeps
   trees and gardens off them and stops if one is not on open ground.
3. **What hangs on the buildings** (`bkpFront`) is placed by `tools/streetledges.ts`: tiled boards, hanging tiles with an emblem, and globe lamps by front doors.
4. **The woods** on the slopes are thinned where trees crowd together (`thinWoods` in `tools/dress/hillhouses.ts`), which keeps the town within its budget of triangles.

#### Millbrook's dressing

Millbrook is a mill town of white clapboard, grey granite and slate. Its drawing is in `src_world/designs/dress/brick-millbrook.ts` and its places are in
`src/city-brick/millbrook-look.ts`.

1. **The buildings** come from the city's history ("Streets with a history"). `src_world/designs/spindle/houses.ts` draws its houses and flats,
   `src_world/designs/spindle/shops.ts` its shops and works, and `src_world/designs/spindle/towers.ts` its mills, hotels and halls. `src_world/designs/spindle/hill.ts` draws the
   houses on the slopes, in eight kinds.
2. **The works' trim** clads the works, docks and warehouses in clapboard, granite or shingle under one of several roofs, chosen by where each stands.
   A few in the fullest blocks stay plain, since trim stops when a chunk is full (`TRIM_FULL` in `src/contents.ts`).
3. **The landmarks** (`MBK_MARKS`) are two white steeples, two water towers of granite and wood, and the great mill with its bell tower.
   `tools/dress/brick-millbrook.ts` keeps trees and gardens off them and stops if one is on water or not on open ground.
4. **What hangs on the buildings** (`mbkFront`) is placed by `tools/streetledges.ts`: carved quarter-boards, hanging signs with one of twelve emblems,
   and carriage lanterns by front doors.

**Golden Hollow.** Golden Hollow is a wine town, and its vines, fruit and lanterns are on every street
so that a view of any corner of it has them. The buildings
come from the city's history ("Streets with a history"): `src_world/designs/harvest/houses.ts` draws its houses and flats,
`src_world/designs/harvest/shops.ts` its shops and works, and `src_world/designs/harvest/towers.ts` its offices, hotels and halls. Trim makes a barn
of a plain works, under one of five roofs (`golProfile`). `tools/streetledges.ts` places what hangs on the buildings (`golFront`): boards, signs with one of twelve
emblems, and lanterns by doors. Cypresses line the avenues and fruit trees the streets. Their leaf, blossom and fruit follow the
season, and so do the vines.

The camera at a stop sees the lowest 3 m of a wall, so the painted pieces stand from 1 to 3 m up it
(`golLow`). They are crate labels, cask heads, rising suns and trellises of vine. They run along barns,
shop windows, side walls and the dock doors no truck uses, each different from the last, and they glow
after dark. None of them covers a door the crew uses (`golFree`).

The script fills the open ground behind the busiest pavements with farm stalls round the market on
42nd St, fruit crates on Pine and Oak Aves, and short vine rows elsewhere. Windpumps stand on 26 of
the strips. The vineyards lie outside the north and south edges.

After dark the beam of each arcade glows orange over its lanterns, and a line of warm light runs along
the eaves of houses and barns, the tops of towers and the short vine rows. The farmhouses on the hills of
the backdrop are lit as well (`BackdropKit.glow`). Hot air balloons drift over the garlands in dry weather without
fog, and they glow at night.

#### Fogcrest

Fogcrest is a misty town of tall painted houses round a red bridge. Its ideas are the bridge and its
skyline in the mist, the houses' bays, gables and steep hats, a carousel of whales and dark conifers.

1. **Buildings** come from the city's history ("Streets with a history"). `src_world/designs/shingle/houses.ts` draws its houses and flats,
   `src_world/designs/shingle/shops.ts` its shops and works, and `src_world/designs/shingle/towers.ts` its offices, hotels and halls. `tools/streetledges.ts`
   places what hangs on them (`fogFront`): shaped boards, signs on iron brackets with one of twelve emblems, and ship's lanterns by doors.
   About half of the docks have a painting on one door that no truck uses, and two in five works and warehouses have one large painting on a
   side wall. `fogPick` chooses the paintings so that no two in one view are alike. The signs and the paintings shine after dark, and from
   shortly before sunset (`FOG_LOOK.glow`).
2. **Recipes** are few: paper fish strung over the road at least 220 m apart, and tubs of hydrangeas round the carousel's park and the
   glasshouse's. The script gives the trees near a crew's door the shapes that they have in the stock files, because the door was placed by
   the wall that shows between them.
3. **Landmarks** stand where `FOG_AT` in `src/city-coastal/fogcrest-look.ts` says: the red bridge and
   the glasshouse. The bridge crosses the river on Octavia Ave, the avenue the truck drives most. Its
   towers and cables are a landmark, and its girders and railings are a recipe of its street (`fogBridge`).
4. **The carousel** is the one mover, and its pavilion is a recipe of its park (`fogRound`).
5. **Mist** is thin (`FOG_LOOK.mist`) and lies on the streets in the early morning and the evening.
   The skyline stands in a bank of mist, with a larger red bridge on two sides, and is lit after dark.

#### Willow Creek's dressing

Willow Creek is a mill town under weeping willows. Its banks are the stage, since nearly every visit
drives a road beside the creek. The streets between have houses and shops from the town's history, behind willows and
lanterns.
"Willow Creek" under "Hill towns" has the streets and the water.

1. Every stock street tree is a weeping willow (`wilTree`). Its crown keeps off the road, and its
   curtains end 2.5 m over the pavement. One curtain in three glows faintly after dark, as do the
   flowers at its foot, and a lantern hangs on its trunk.
2. Both banks have reeds, stones, lily pads and flowers along the water's edge (`wilEdge`), which
   hide the terrain's 2 m steps. The dressing script ends them short of the pavements. Willows, lanterns, jetties and picnics stand behind them.
   These are placed in the frames of `WIL_REACHES`, the creek's ten reaches, through
   `D.addToStreet(null, ...)`, which lifts each piece by the ground under it.
3. Three of the ten road bridges are covered and the others have lit rails. A covered bridge is drawn
   with boxes and open trusses, with no `facadeBox` across its opening.
4. The landmarks are the mill beside the weir, great willows hung with lanterns and great yellow
   ducks (`GREATS` in the dressing script). They stand on open ground at the places the truck looks
   at most, worked out from its routes, and the script stops if one is not clear of road and water.
   One more willow is on an island in Willow Lake. They are recipes in their chunks (`wilMill`,
   `wilGreat`), so they cost a draw call only where their chunk is in view. The island's willow is
   drawn with the movers. The mill's wheel is a mover whose rim keeps the water's 1.6 m/s.
5. The other movers are swan boats, rowing boats, sky lanterns, the derby's yellow
   ducks and floating lilies, and one duck 11 m tall on Willow Lake. A derby duck rides a reach from
   bridge to bridge, so it appears and leaves under a deck. The spray at the weir and the riffles is a
   mover too, since `CityDress.smoke` would cost a draw call of its own.
6. One of a loading dock's doors is painted with a sign, and a string of lanterns runs along
   its wall (`wilDock`). This is a recipe, since the trim's cap leaves none for the full chunk that a
   dock stands in. A bay in use has its picture behind the dark doorway that `src/dockfx.ts` draws.
   Only the plain works, docks and warehouses take trim from the dressing, until a chunk has used nearly half its
   allowance (`wilLean`).
7. The houses, shops, flats and hotels come from the city's history (`docs/histories/willow-creek.md`, and "Streets
   with a history"). `src_world/designs/willow/houses.ts` draws its houses and flats, `src_world/designs/willow/shops.ts` its shops and
   works, and `src_world/designs/willow/towers.ts` its hotels, banks and halls, with the pieces they share in
   `src_world/designs/willow/willow.ts`. The Millrace, a quarter on both banks below the weir, has flat fronts in earth paints.
   `tools/streetledges.ts` hangs the signs and lanterns (`wilFront`). The houses on the slopes have eight designs of
   their own (`src_world/designs/willow/hill.ts`). A willow that would stand before a door or in a crew's way moves along its
   street or is left out, as Elm Grove's elms do.
8. Flower boats, stalls and flower beds stand at least 60 m apart on the streets (`APART` in the dressing
   script), so that a corner has one at most and many have none. A park's kiosk is a kerb stop on a lawn. It
   has one stall, one bed and one lantern by the pavement, with lit willows behind them.
   On a garage's roof, the derby's arch (`wilGate`) stands round the stair tower with its sign above it.
9. The recipe lights do not light the creek's water, so what floats on it glows in its own colour.
   Farm windows on the hills light the horizon after dark. They are the backdrop's `glow`, one draw call at night.
10. A snowy winter has thin bare strands on the willows, one in three of them white, under a cap of
   snow, and holly for flowers. It has
   fewer greens than the other seasons, so `wilGreen` picks within the season's own list.

#### North Harbor

North Harbor is a container port whose boxes have spread inland. Its ideas are the working harbour,
buildings in one bold colour like containers, warehouses with one great word or number, and a few strings
of signal flags by the water. `src_world/designs/dress/port-north-harbor.ts` draws all of it but the houses, shops
and offices.

1. **The great cranes** stand astride eight streets, where the truck most often has one ahead of it.
   Their legs are a recipe (`norCrane`), so they are cut away before the truck, and the rest of each
   is a landmark that starts 15.6 m up. A container runs out along each boom. In fog they fade with the
   streets round them (`CityDress.marksFog`).
2. **Yard gantries** (`norGantry`) stand astride the busier streets, and a lit container crosses the
   street under each, at least 15.3 m over the road.
3. **The ship** at the container wharf is 210 m long, and the horizon is a line of cranes, with their
   booms lit after dark.
4. **Containers** stand in stacks behind the pavements (`norStack`), and a few stand on end
   (`norPod`). Each has a number on its
   sides. None stands within 24 m of a dock's mouth, where a camera films trucks backing in.
5. **One sign to a building** is the most there is, and it shines after dark (`norSign`). A dock has one
   painted door, which trucks do not use, with one of eight pictures or symbols chosen by where the dock
   stands. The hut at a kerb stop has a number beside its door.
6. **Great words and numbers** (`norGreat`) stand on one wall of a warehouse or a dock.
7. **Signal flags** are the international code flags, drawn as rectangles (`NOR_FLAGS`). They fly on
   wires across six streets by the water (`norFlags`).
8. **Yellow hatching** (`norHatch`) marks the six busiest crossings by the water.
9. **The houses, shops and offices** come from the city's history (`docs/histories/north-harbor.md`, and
   "Streets with a history"). `src_world/designs/box/houses.ts` draws its houses and flats, `src_world/designs/box/shops.ts` its
   shops and works, and `src_world/designs/box/towers.ts` its offices, hotels and halls, with the pieces they share in
   `src_world/designs/box/box.ts`. The Hythe, a quarter from Market Ave to Bryant Ave, has bare brick, lime and tarred
   boards. `tools/streetledges.ts` hangs the signs (`norFront`): wall signs, hanging signs with one of
   twelve emblems, and caged lamps by doors.
10. **The trim** clads the plain works, docks and warehouses in ribbed metal of one colour with one bold shape
    painted on it, and gives them a crane rail, ducts or roof vents. Its colours are chosen so that two side
    by side differ.

Every broad tree of the style stays, and a shrub (`norShrub`) stands where each conifer did. The posts
of the cranes, gantries and strings keep out of the trees' crowns.

#### Pleasantville

Pleasantville is a small town in the 1950s, mad about the space age and about its supper. Its shops and
landmarks are bright, and the painted walls of its works lie between them.

1. **Buildings.** The town's houses, shops and offices are of its own types, drawn by
   `src_world/designs/spaceage/houses.ts`, `src_world/designs/spaceage/shops.ts` and `src_world/designs/spaceage/towers.ts` from the kit in
   `src_world/designs/spaceage/spaceage.ts`. All the panes of one shop are numbered inside one run of three, so that a shop has one kind
   of window (`pvkShopCell`). The Old Depot, a protected quarter of brick stores and farmhouses, lies in the
   south-west, and its covenant is in `docs/histories/pleasantville.md`.
2. **Signs and lamps** (`pleFront`) hang on the fronts: boomerang, lozenge and cloud boards, signs on rods, and lamps by
   the doors. `make streets` hangs them after the buildings stand.
3. **Works, docks and warehouses** are clad in painted sheets with circles, stripes, panels or zigzag edges, chosen by
   each building's seed. Park pavilions have striped tent roofs.
4. **Pictures** (`pleArt`) are a starburst, a rocket, a boomerang, a record, a sundae and an atom, and they shine after
   dark. The dressing script puts a giant one beside the door of a works here and there, and keeps two of the same
   picture streets apart.
5. **Recipes** follow the streets the truck drives most: bunting over the road, signs that spell a word, drinks machines,
   telephone boxes, picket fences with a gap at each door's path, carports with finned cars, and giant rockets, ringed
   planets and atoms on the roofs of the works. A third of the roof things turn.
6. **Tall signs** (`PLE_TALL` in `src/city-mainstreet/pleasantville-look.ts`) stand all over town: a cone, a doughnut, a
   television and others on striped masts, with a milkshake for a water tower (`PLE_TOWER`). The dressing script and the
   town's history read their yards from `PLE_YARDS` and leave them clear.
7. **Landmarks** are the Starlite drive-in, whose screen plays the city's four painted frames, the Comet diner, the
   bandstand and the rocket playground.
8. **Movers** are three flying saucers with green beams, carhops on skates, the turning signs and the drive-in's two
   searchlights.

Most signs are lettered in the solid batch with `pleWord`, because each chunk given a lamp batch costs a draw call.

#### Ironworks

Ironworks is a brick town that works hot iron, with plain streets between a few great fires. Its pieces are
drawn in `src_world/designs/dress/brick-ironworks.ts` and placed by `tools/dress/brick-ironworks.ts`, and five ideas
carry it.

1. **Landmarks.** The Iron Smith, 47 m tall, strikes his anvil in the park at (166, 223). A great flywheel
   turns in the park at (39, 164) and two more turn elsewhere. A Great Pour, a ladle that empties into a
   mould, stands at two of the town's gates. The dressing script stops if one of them reaches into a street,
   water or a building.
2. **The skyline** is slag heaps with iron still running down them, and chimneys and gasholders between them.
3. **Iron over the streets.** Lattice gantries cross some of the busiest streets, with a turning gear in two
   of every three (`iroGantry`), and rails run down the middle of those streets. The streetlights are
   baskets of fire.
4. **The works.** Dock doors are black iron. A few works have one great picture, furnace or gear on a wall or
   on one shut dock door (`iroArt`), and the others are plain. A few have a great gear or a steam hammer on
   the roof (`iroCrown`), or a chimney with a flame at its mouth.
5. **The shops.** A shop has dark iron columns and a canopy with a lit hem on its street side, and one
   picture window (`iroFront`). Houses and flats are the stock ones in the town's brick.

The dressing script gives each place the painted sign whose nearest copy is furthest away (`iroPic`). The
nine signs share the city's cell of the facade atlas (`src_world/art/panel-brick-ironworks.ts`). The stair
tower of every other parking garage carries one between two fires, and the rest have a hearth (`iroTower`).

Everything that burns is drawn in colours that shine after dark (`IRO_OWN`). Those colours are also redder
than a screen can show (`iroFire`), which changes nothing by day or by night and keeps the fires bright at
dusk, before the lamps come on. Flames sway and sparks fly in arcs, and no light switches on and off.

#### Steelton

Steelton is a steel town of enamelled panels, rust and bare frames, with three construction cranes turning over its streets. Its drawing is
in `src_world/designs/dress/brick-steelton.ts`, and `tools/dress/brick-steelton.ts` places the cranes.

The buildings come from the city's history ("Streets with a history"). `src_world/designs/girder/houses.ts` draws its houses and flats,
`src_world/designs/girder/shops.ts` its shops and works, and `src_world/designs/girder/towers.ts` its offices, hotels and halls. The works, docks and
warehouses are trimmed with outside frames, bands of enamel, rust and lit stair towers, and leave the walls in `STE_BARE` clear for billboards
and murals. `tools/streetledges.ts` places what hangs on the buildings (`steFront`): enamel signs, steel plates on brackets with one of
twelve emblems, and lamps by front doors.

Four rules place and move the cranes.

1. **The feet** stand on pavements beside three of the streets the truck uses most, at least 300 m
   apart. Each base needs a clear circle 1.1 m in radius, away from crew work areas, doors,
   driveways, corners and everything already standing there.
2. **The clearance** comes from the stock city's highest surface within 27 m of a base, sampled every
   3 m by the dressing script. The slewing ring stands at least 34 m up and 14 m over that surface,
   and the load's lowest flange is 11 m below the ring. The script rejects a site that needs a mast
   over 48 m.
3. **The drawing** splits each crane into a foot recipe, a lattice-mast landmark and a moving jib.
   The foot registers its pavement obstacle, and the mast stays with the jib after the foot's chunk
   fades out. These parts use the city's shared landmark and mover batches.
4. **The motion** is one full turn in 240 seconds, with the three cranes a third of a turn out of
   phase. Each jib carries an I-beam from its trolley, and its pose is a pure function of journey
   time.

#### Gray Haven

Gray Haven is a fishing town of weathered grey walls, white trim and oxide red under a sea mist. Whales' ribs and boats' hulls over two of its streets are what make it its own. Its
drawing is in `src_world/designs/dress/port-gray-haven.ts`, its pictures are in `src/city-port/gray-haven-art.ts` and its
placing is in `tools/dress/port-gray-haven.ts`.

1. **Buildings.** The houses, shops and offices are built from the town's history ("Streets with a history"). A plain works,
   dock or warehouse wears shingle bands, corner boards, louvres and vents, chosen so that two side by side differ.
   Shops carry a driftwood nameboard or a sign on a rope-wrapped arm, with twelve emblems, and doors have an amber
   ship's lantern that is lit after dark (`gryFront`). Garages are the stock ones. The Lee, a quarter south of the
   harbour, keeps its paint and tar, and its paper is in `docs/histories/gray-haven.md`.
2. **Pictures.** There are 17 of them, such as a lobster, a puffin and a cat with a fish, and they are lit after
   dark. One works in three has a large one on one wall, and a dock has one, or a sign from the painted panel, on one
   shut door. The script gives each place the picture whose like is farthest away, and keeps clear of the doors.
3. **Districts.** Whalebone Walk is an avenue of whales' ribs (`gryArch`). It is the six blocks in a row, open to
   the sky, that the recorded drives most often have ahead of them, which the script works out and prints
   (Spruce Ave). The Fish Market on 2nd St has lines of painted fish over it (`gryLine`) and a few shoals on its
   pavements. The Boatyard on 7th St has a few hulls slung over it (`gryDory`) and boats on props beside it.
   1st St, under the freeway, has four strings of glass floats (`gryFloats`) and a picture on every eighth pier.
   Where no two clear places on the kerbs are opposite, a piece crosses its street at an angle.
4. **On the ground.** A few boats on props, nets on racks, lobster pots and rocking harbour buoys stand about the
   rest of the town, where the pavements and the ground behind them are free. The script stops if one stands
   in a dock's yard.
5. **The landmark.** A lighthouse stands in the sea off the town's north-west corner, on a stone pier among
   rocks (`gryTower`). It is the town's only one: `CityDress.sea.lighthouse.mark` leaves out the usual one
   and keeps the boats clear of this one. In 17 of 40 visits played headless, a clear line runs to it from behind
   the truck, as the road in from the west and the wharf's docks are both near it.
6. **Its light** is the one every lighthouse has (`lighthouseLight`).
7. **The backdrop.** A low headland and a bank of mist lie all round. One hazed tanker lies far out to the north,
   over the sea, with a few faint lights after dark.

A look that lists its trees' kinds has every tree's kind drawn afresh, which moves trees against doors, so
`GRY_LOOK` leaves them out. More than 110 m away a chunk is drawn without its pictures' details, nets and pots
(`Batch.fineFrom` in `src/geom.ts`).

#### Rainier Bay

Rainier Bay is a town of cherry trees and painted houses under one white mountain, with a market hall at
its busiest corner, a flower farm beside Market Ave and seaplanes over its avenues. Its houses,
shops and offices are the town's own, and its [history](histories/rainier-bay.md) says why they stand as they do. Its drawing is in `src_world/designs/dress/port-rainier-bay.ts` and its placing in
`tools/dress/port-rainier-bay.ts`.

1. **The mountain** stands due south, where the avenues point. Its snow is in `BackdropKit.glow` too, which
   turns it rose as the sun sets. `BackdropKit.glowNight` then dims it to a faint cool tone for the night.
2. **Trees.** The script gives every tree a place in the look's list of six colours: three cherries, a red
   maple and two greens. The order is the same in each season's list, so a cherry stays a cherry when it
   turns red in autumn and stands bare in winter. Every broad tree of the stock city is broad.
3. **Fronts.** Four shops in five have signs with one of twelve emblems, such as a salmon or a teapot, on a board under
   a small lifted roof or on a red arm (`raiFront`). Square lanterns hang beside doors. The first streets behind the river landing,
   the Slips, keep dark hull paint and closed boat halls among the bright ones. The plain works have trim of their own, and
   one in four has a large picture on a side wall.
4. **Docks** have a picture on one shut door that no truck uses.
5. **The Market Hall** (`raiHall`) stands on block 357 in place of a park. The script lists the doors of the
   four pavilions that stood there with `raiDoor`, so its deliveries are as they were. Its clock tower is a
   landmark of its own. The market stalls (`raiStall`) and the strings of lanterns (`raiString`) are near it.
6. **The river.** Houseboats (`raiBoat`) and moored seaplanes (`raiPlane`) lie along both quays, and a few
   racks of canoes stand near the water. `CityDress.moorings` says that a city's recipes moor its boats, so
   that none of the usual ones lies in the same water.
7. **Landmarks.** One pair of leaping fish (`raiFish`) spans the street at the South Gate, where a visit comes
   in. The hall's clock tower, a Ferris wheel at the east end of 6th St, a seaplane on a mast and an octopus
   in a top hat stand where the truck's recorded drives (`tools/dress/kit.ts` `use`) have the most of their
   way ahead in plain sight of them.
8. **Movers.** Two seaplanes fly one closed way along the river, Market Ave and 6th St and out over the sea,
   and the wheel turns.

#### Seacliff's white town

Seacliff is dressed as a whitewashed town with blue doors and domes, and its ordinary streets carry the
look, since the truck is on the cliff road for under a twentieth of its time there. The plan of the town
is under "Seacliff". `src_world/designs/dress/coastal-seacliff.ts` draws the dressing. All of the town's stock trees
and cars stay, but for the trees where one of its own pieces stands.

1. **The houses and shops** are the town's own (`CityDress.building`). A house is a stair of white cubes
   with a terrace, topped by a blue dome, a vault, a low tiled roof, a pergola, a parasol or washing.
   Its walls are plain between the shuttered windows. A shop has an arcade whose painted arches light up after dark. The
   arches narrow beside a double delivery door.
   Both cut their windows, doors and signs from the city's one painted panel (`SCL_PICS`).
2. **The streets** have a white gateway with a bell (`sclGate`) over a third of the ones the truck drives
   most. Valley Ave, the main shopping street, is the only one with strings of pennants and lanterns
   (`sclString`). The cable line and the shore road stay open. Garden walls with blossom stand before the
   houses that take no deliveries (`sclYard`). Pots stand before houses and shops, café tables before the
   shops that are cafés, and painted boats only near the cliff. All are clear of the crews' work areas.
3. **The bell towers** (`sclTower`) are 19, 25 or 31 m tall, with clocks and bands that light up after dark. A
   tower reads on the board only from within about 125 m, so each stands beside a street, at one of the
   sites that the truck's drives look at for longest (`TOWERS` in `tools/dress/coastal-seacliff.ts`).
4. **The docks** (`sclDock`) have a row of lanterns between their doors and the town's name once, on the
   edge of a canopy or on the wall. Three docks, each out of sight of the others, also have a painted sea
   (`SEAS` in the dressing script). Both are lit after dark. The works and sheds are plain.
5. **The headland** has the lighthouse on a bastion of rock out from the cliff (`sclBastion`), a
   church with the town's largest dome and three windmills. Its two beams sweep over the town after
   dark. The lanterns on the sea wall (`sclRail`) mark the cliff's edge.
6. **The backdrop** is open sea with three islands to the west and dry hills to the east. Villages on
   them light up after dark.
7. **The parks** have chapels, lavender and broom, with a boat or two by the sea. These are outskirts recipes, since each then
   stands at the height of the ground under it, where a block's own recipes all stand at one height.
8. **The rim** is the field side of North Road, East Road and South Road. Garden walls with lit gates,
   lavender, broom, chapels and a few bell towers stand along it. North Road has them only
   at its west end, clear of the view that the truck has as it arrives by the north gate.

Nothing is added to the tiles 2,-12 and -2,10, which hold garages and are the town's heaviest.

The script stops when a landmark stands in a road, in the water, on a turning circle, against a building or
across a garden's fence.

#### Saguaro Springs

Saguaro Springs is an adobe town built round its hot springs. Its drawing is in
`src_world/designs/dress/desert-saguaro-springs.ts` and its places in `tools/dress/desert-saguaro-springs.ts`.

Its houses, shops, inns and offices come from the city's history ("Streets with a history").
`src_world/designs/earth/houses.ts` draws its houses and flats, `src_world/designs/earth/shops.ts` its shops, chapels, motels and
workshops, and `src_world/designs/earth/towers.ts` its bathhouses, inns and offices, from the earth parts in
`src_world/designs/earth/earth.ts`: soft masses with worn edges, stepped and curved gables, beam ends, timber porches, brick
copings, deep windows, domes and bell walls. Rammed earth is drawn as uneven bands of colour that turn a corner at
one height. `tools/streetsprings.ts` hangs painted signs, a few murals, paper lanterns, strings of chillies, swags of
coloured lamps and bougainvillea on the buildings (`sagFront`), clear of the doors that deliveries use.

The works and the park pavilions are stock buildings, which the trim covers with plaster (`sagLot`). A works has its
door between lanterns, and a pavilion has painted windows and a timber porch. The painted pieces come from the city's
painted panel, whose one lit cell holds them all, and `SAG_ART` in the dressing file gives each piece's place in it.

The script chooses the murals of the works one by one as `sagPicture` recipes, each on a wall the truck passes with no
door in it. The same mural never hangs twice within 170 m. A dock has a picture on one shut door, and a garage has two
on its stair tower (`sagStair`). Their colours are multiplied by 1.5 before they are stored (`sagBright`), which keeps
them bright in shade and at dusk, and the roof suns' by 1.9.

Every stock tree's place keeps something: cactus, ocotillo, agave or a palo verde, with the same obstacle
on the pavement. A few on the shopping streets are pinwheels, whose wheels are movers. Beds of
bougainvillea and cactus stand in the gardens and at some corners, and none in a block with a loading
dock. Beds and garden walls are pavement obstacles, so no food truck parks in one.

Eight blocks have a cactus garden with a hot spring, and smaller springs stand behind the pavements. The
script tests each spring against the walls round it. After dark the pools shine and paper sky lanterns
rise from them. Only springs well apart steam, since each source of steam that is drawn costs 1,760
triangles.

Its landmarks in the town are a white mission, which is a gable and a bell tower raised from a roof across
from the hot-spring plaza, great suns on seven other roofs, and a clay jar 11 m high near the end of
44th St. A sun's rays are a mover and turn slowly. All the landmarks share one mesh, so another one adds
triangles and no draw call.

Cactus and white villages stand on the foothills of its backdrop, which are white when snow lies. The villages' windows are in the backdrop's `glow`, which
is drawn only after dark, and the whole skyline fades in fog.

#### Sun Mesa

Sun Mesa is a highway town whose buildings compete to be known by their shapes. Its drawing is in
`src_world/designs/dress/desert-sun-mesa.ts` and its places in `tools/dress/desert-sun-mesa.ts`.

Its houses, shops, casinos and hotels come from the city's history ("Streets with a history").
`src_world/designs/road/houses.ts` draws its houses and flats, `src_world/designs/road/shops.ts` its shops, filling stations and giant
objects, and `src_world/designs/road/towers.ts` its casinos, hotels and offices, from the shapes in `src_world/designs/road/road.ts`: domes and
other turned shapes, metal huts, fins, banks of sun panels, shade sails and outlines cut from a thick board.

`tools/streetneon.ts` hangs neon on the buildings (`smnFront`): words on boards or standing on a roof, pictures, upright
signs with an arrow, and lines of bulbs and tubes. Nearly every front on the Strip has some, and fewer elsewhere. Each piece
goes where the wall is flat, has no window and has nothing before it. The neon is drawn in the tile's lamp batch, so it
adds no draw call.

On the streets, Joshua trees stand in place of many stock trees (`smnTree`), and the streetlights are leaning masts with a saucer lamp.
Eighteen roadside figures stand on lit plinths, in six kinds: a rocket, a dinosaur, a robot, a hare, a
cactus and a saucer (`smnFigure`). Fourteen neon atoms on posts turn slowly (`smnSpin`), and they are movers.

#### Elm Grove

Elm Grove is a college town of red brick, pale stone and slate under tall elms, hung with the
college's maroon and gold. Trim, streetlights and elms carry the look, and the college's towers stand out over the roofs.

1. The stock street trees are elms (`elmTree`), and more stand between them on the streets the truck
   uses most, so that the two rows make an avenue. An elm that would stand before a door or in a crew's
   way moves up to 12 m along its street, and is left out where there is no room. A crown stays 5.3 m or more from the street's
   centre line, which leaves the high camera a clear slot between the rows. The script shortens a
   crown that would meet a building. Within 4.5 m of a corner the stock tree
   stays as it is, since a camera over a junction would look down on an elm's wide crown. No elm is
   added within 12 m of a stop, where a camera at the kerb would look past its trunk. Two park trees
   in the way of the band are left out. Under snow an elm is bare, with snow on its twigs and along the pavement's two edges.
2. The houses, shops, offices and halls come from the city's history (`docs/histories/elm-grove.md`, and
   "Streets with a history"). `src_world/designs/college/houses.ts` draws its houses and flats,
   `src_world/designs/college/shops.ts` its shops and works, and `src_world/designs/college/towers.ts` its halls, hotels and
   offices, with the pieces they share in `src_world/designs/college/college.ts`. The Seminary Yard, a quarter about Elm Ave
   and Walnut Ave, has walls in pale paint and boards. `tools/streetledges.ts` hangs the signs
   (`elmFront`): painted boards, hanging signs with one of twelve emblems, and Gothic lanterns by doors.
   The trim gives the plain works, docks and warehouses brick piers, stone bands and one of six roofs,
   chosen so that two side by side differ. It is all in the solid batch, since a waving flag would add a
   draw call to each chunk that has no signals.
3. Posters and banners hang here and there on the walls of shops and works (`elmWall`), clear of the
   doors. Each is 20 m or more from the next, and none of the same kind is within 50 m. A dock has the
   college's name, lanterns and banners at the doors its trucks use (`elmDock`). Stars lie in the
   pavements of the busiest shopping streets (`elmPave`), 40 m or more apart. All of them shine after
   dark, and they are recipes of their own because a chunk that is already full draws no trim.
4. The college's owl stands on plinths along the pavements in ten paint schemes, 90 m or more apart. It
   has a face on each side, and the front one looks to the road, turned a little to the traffic. Five
   giant ones stand on park lawns and on the two roundabout islands.
5. The landmarks are towers of three kinds, which rise at the ends of the streets the trucks drive
   most (`ELM_TOWERS`): a clock tower, a white steeple and a drum under a copper dome. The movers
   are the college band on its lawns (`ELM_LAWNS`) and hot-air balloons that ride at tethers beside
   the busiest streets (`ELM_AIR`).
6. The city's cell of the facade atlas is one sheet that `elmPic` cuts into banners, signs and
   posters.
7. The smallest pieces, such as pennants, porch posts, lights, stars and bicycles, are marked as fine
   (`Batch.fineFrom` in `src/geom.ts`). A chunk is drawn without them while all of it is over 110 m
   from the camera, where they are too small to see.

#### Midtown

Midtown is a calm town of dark brick whose theatre streets blaze with white letter boards, round bulbs and
red curtains. `src_world/designs/dress/metro-midtown.ts` draws all of it. The theatres, shows and signs are invented.

1. **Theatres** are some of the buildings that the history of its streets put up ("Streets with a history"):
   playhouses, towers with a theatre in their base, and old houses let as walls for signs. Each has one piece on
   its front (`midShow`), which `tools/streetshows.ts` lists when the streets are built. A theatre has a marquee
   with chasing bulbs and a title, and an upright sign where no tree or post is in its way. Every other ground-floor window
   has a pair of posters, a small stage with a player on it, a ticket booth or a chorus line on a blind
   (`MidWall.art`). The tool gives each theatre the title whose nearest copy is furthest off.
2. **Houses, shops and towers** are the dense city's types: brownstones, tenements and apartment houses
   (`src_world/designs/metro/houses.ts`), hotels, lofts and small old shops (`src_world/designs/metro/avenues.ts`) and the towers of each zoning law
   (`src_world/designs/metro/towers.ts`).
3. **Docks and garages** are the stock ones with a little trim. A dock has a curtain on one of its
   doors and a word on a band over them. A garage has two posters and a prop on its stair tower
   (`midGarage`, which is listed, since a full garage's tile holds too many triangles to take trim).
   Warehouses, park huts and yards are the stock ones.
4. **Streets** have a three-globe lamp, with a poster on each side of it before a theatre, and the stock
   trees clipped into balls. A crossing with a theatre by it has a gold star (`midStar`). A theatre whose door is
   level with the pavement has a red carpet to the kerb (`midCarpet`), which is left out under snow and where something
   stands in its way. A tree in front of a marquee has a taller stem, which holds its ball over the bulbs. Five of the
   parks have one stage prop each (`midProp`).
5. **Gates** cross the busier streets, 15.6 m over the road: a theatre's curtain, the boards of a
   kicking chorus line, or a prop some 19 m tall. The dressing script puts the chorus lines and the
   props where the truck most often has one ahead of it. After dark four searchlights on nearby roofs
   (`midSpot`) follow two spots that wander over each prop, and a prop shines only where a spot falls on
   it (`CityMark.spot`, `spotAt` in `src/citymovers.ts`).
6. **Stages** in a few parks each hold three more of the chorus, kicking at eye level (`midTrio`).
   Every dancer in the city is a copy in one pair of movers, so more of them add no draw call.

One method, `MidWall.fig`, draws the six stage props at every size, from a garage's to a gate's.

A gate has two parts. Its feet are a recipe (`midGate`), and all that is over the street is one of the
city's landmarks (`midOver`). A city tile is drawn when its tallest piece shows over the roofs, so a
gate held by its tile would have the whole tile drawn from streets away.

The bulbs chase only on a tile with traffic signals, which has a mesh of lamps already. Elsewhere they
shine steadily, since a mesh of lamps for them would cost a draw call.

#### Empire Point

Empire Point is an Art Deco city of ivory and charcoal, trimmed in jade, coral and gold. Its style is
carried by the pieces that line every street, since the truck's camera stays low and sees few tall
buildings. `src_world/designs/dress/metro-empire-point.ts` draws all of it.

1. **Buildings** come from the city's history ("Streets with a history"). `src_world/designs/deco/houses.ts` draws its houses and flats,
   `src_world/designs/deco/shops.ts` its shops, workshops and exhibition halls, and `src_world/designs/deco/towers.ts` its offices, hotels and
   towers.
2. **Lights and signs** are hung by `tools/streetrays.ts` where a front has room for them (`empSign`): a canopy with a lit edge, an
   upright sign, a lit fan over a front door, and lit lines over shop windows and under the roof. A turning
   sun stands on some corner drums (`empWheel`), and a side wall over a lower roof may have a picture (`empPoster`).
3. **Docks and warehouses** are the stock ones with trim. One shut dock door has a painted panel, and
   the platform's edge has speed lines. A dock with no shut door has half a sun laid in its yard
   instead. The other walls are plain between dark piers at their ends. A garage has art on its roof's stair
   tower (`empGarage`).
4. **Streets** have a torch-shaped lamp, clipped evergreen columns for trees and a sunburst laid in
   each four-way junction (`empSun`). A sun gate (`empGate`) crosses each of the busier streets on
   two pylons, its fan of rays 15.6 m over the road.
5. **The spire** stands astride a street on two legs, and nine lower ones stand astride others. The
   dressing script places them where the truck most often has one ahead of it, since a tower set back
   from a street is hidden by the buildings along it. The spire has an airship moored to its mast and
   searchlights after dark. Lit cars climb all ten. The scene's blimp flies well over anything tall,
   so it never meets the airship.
6. **Three grand buildings** fill a block each (`empGrand`), in place of the shops there, on the blocks that the
   most visits drive past and well away from the spires. The Sunburst is ivory under a crown of gold
   arches, 142 m to the tip of its needle. The Ziggurat is a stair of jade and coral setbacks, 107 m tall. The Torch is black,
   has eight sides over its lowest floors, and ends in a flame of gold fins at 138 m. A tile draws a
   building's ground floor, with a great entrance and six fanlit bays on every side. The rest is a
   landmark (`empGrandTop`), so it shows over the roofs. The kerb doors are where the shops had them, and each is
   one of the three ways in at a great entrance.
7. **The skyline** is two lines of hazy hills and the low blocks of the town's far side (`CityDress.backdrop`).
   A few blocks have a light on after dark (`BackdropKit.glow`), and all of it fades in fog (`BackdropKit.fog`).

The grand buildings' piers are laid out round the doors, so the dressing script lists each of their doors
where the stock wall had it (`doorSpot`). Without that, `make clearstops DOORS=1` takes the wall
between two piers for the whole wall and moves the door.

### Named districts

A named district is a stretch of a city dressed by hand with recipes of its own kinds, listed in
the contents file like any other item. Two cities have one. Sun Mesa's neon strip runs along 42nd St, from the junction at x = 69
to the one at x = 549. Steelton's Anvil Lane is an old brick lane on 44th St's two blocks from the
junction at x = 249 to the one at x = 369, described under "Anvil Lane" below.

The strip has two parts of its own, among shops, casinos and hotels from the city's history ("Sun Mesa").

1. **Pylon signs** stand on both pavements, two to a block, in five kinds (`stripBlade`,
   `stripArrow`, `stripAtom`, `stripMotel` and `stripDisc` in `src/strip.ts`). Each is listed under
   the street it stands on. Its mast stands 7 m from the street's centre line, and its sign
   reaches back over the pavement or forward over the road, at least 5.9 m up.
2. **Gateways** (`stripGate` in `src_world/designs/shared/stripgate.ts`) arch over the street at each end, their feet
   on the pavements, with a "THE STRIP" sign hung from the arch at least 7 m up.

Every mast and gateway foot stands clear of the truck docks' driveways and the junctions'
crosswalks. Every neon tube and bulb is drawn in its tile's lamp batch, which blinks
and chases them (`src/signallamps.ts`), so the strip adds triangles to batches that are already
drawn and no draw call, object or light. Its pylons and gateways come to about 19k and 8k triangles.

#### Anvil Lane

Anvil Lane is a street dressed as an old brick lane, and to everything that drives or walks it, it
stays an ordinary two-way street. Its city file tags its two streets `lane` and names them, and that
tag alone changes how the street is paved (`buildStreet` in `src/citystreets.ts`). The road and the
sidewalks are clay pavers in herringbone, in two clays, drawn by the ground's shader
(`PAVE_BRICK` in `src/paving.ts`). Granite setts cross each end in place of the crosswalks, run
down the middle as a gutter and along each kerb, and cross the road every 5 m or so, so the pavers
lie in panels that read at the board's resolution, where a paver is far smaller than a pixel. The
lane has no painted line. Its streets are also tagged `scenic`, so the truck drives the lane on
about two visits to Steelton in five, where it would on about one in six.

The rest is dressing listed under its two streets, each kind drawn by `src/lane.ts`:

1. Lanterns and hanging baskets on iron wall brackets, 4.75 to 4.95 m up (`laneLantern`,
   `laneBasket`). The lanterns light the lane after dark through the lamp map, as streetlights
   do; the lane has none of either, nor street trees.
2. Strings of lights zigzagging from wall to wall over the road, at least 6.1 m up
   (`laneLights`), and an iron arch over each end with the lane's name, its name board at least
   6.3 m up (`laneArch`).
3. Cast-iron bollards and barrel planters along the kerbs, and a café's tables and parasols in front
   of the diner (`laneBollards`, `lanePlanter`, `laneCafe`). All of them keep out of the kerb
   stops' work areas, which `tools/clearstops.ts` checks.

The lane's one-storey shops were raised to two or three storeys, so the strings of lights have walls
to hang from on both sides. Everything is drawn into the chunks' existing batches, and the lane adds
about 16k triangles, 7.3k to each of its two street chunks, and no draw call, object or light.

### Streets with a history

The houses, shops and offices of Ironworks, Midtown, Metropolis Heights, Empire Point, New Harbor City, Palm Vista, Saguaro Springs, Sun Mesa, Red Rock, Dry Gulch, Brickport, Millbrook, Steelton, Fogcrest, Golden Hollow, Twin Peaks Bay, Seacliff, Cedar Junction, Elm Grove, Gray Haven, Pleasantville, Maple Falls, Willow Creek, Rainier Bay, Puget Point, North Harbor, Ferryport and Inkwell are built from the history of each street, so
neighbours resemble each other for a reason and seldom repeat. `tools/streethistory.ts` works the
history out when the city is drafted, and its header lists the steps: who platted the land, what the zoning allows, who
built on each lot, what each boom replaced and what owners changed since. The scene draws only the
finished buildings. A page for each city in `docs/histories/` (`docs/long-day-histories.md` lists them) tells its history: its laws and booms, and what each left
on the streets.

1. **The recipe.** Each building is one `bldg` recipe, which holds its lot, type, year, storeys,
   material, colours, front door and later changes (`src/streetbuild.ts` `Building`). `model` is its
   builder's design number: two buildings of one type, size and model are the same design.
2. **The types.** Each style's designs are in a folder of `src_world/designs/`, which lists for each type
   the years, sizes and materials it admits (`BuildingType` in `src/streetbuild.ts`).
   `src_world/designs/all.ts` names every table of types, and `docs/building-tables.md` says how to add one
   and how the designs reach the scene.
3. **The town.** `TOWNS` in `tools/streettowns.ts` holds what is particular to a city: when it was
   founded, its fire, its booms, how rare its matching rows are, the types each zone admits and its
   paint and masonry. Ironworks' mills also built rows for their workers, on the streets beside the
   works. Midtown's lots were cut narrow and high buildings were allowed from the start (`plots`, `high`). Each boom joined the lots
   it could buy, so its towers stand next to old buildings whose owners never sold. Metropolis Heights has two parts with builders of their own: the blocks round Lantern Street (`quarter`) and the
   streets beside the works (`beside`). In Empire Point each landowner bought from one of three
   palettes of brick (`kilns`). New Harbor City's old harbor has one mix of types on its shopping streets and another on its
   streets of houses (`quarter.homes`). In Palm Vista a hotel or a shop may stand back behind a forecourt (`forecourt`), some lots are left open for a lawn or a
   pool (`empty`, `pools`), and no building goes up under a landmark (`clear`). In Sun Mesa and Red Rock few of the first builders put up two houses alike (`lone`). In Dry Gulch, as in Red Rock, each house on a slope has a kind that its near neighbours do not (`tools/dress/hillhouses.ts`). Ravensgate lays out its own fronts (`Town.front`, `tools/ravenstown.ts`), because its rows were built three to eight houses at a time. A city without an entry keeps the rules' blocks.
4. **The city's own pieces.** Those on a rebuilt block stay where they were, except a shopfront that
   belongs to one type (`Town.piece`), which is placed again, the kinds that went with the old buildings (`Town.gone`), and a piece standing on the ground that a new building now covers. Ironworks' iron canopy stands on the
   cast-iron buildings alone (`ironfront`). `make dress` starts from the stock blocks, so a city
   that is dressed again needs `make streets` after it. The dressing scripts of Metropolis Heights, Empire Point, New Harbor City, Palm Vista, Saguaro Springs, Sun Mesa, Red Rock, Dry Gulch, Brickport, Millbrook, Steelton, Fogcrest, Golden Hollow, Twin Peaks Bay, Seacliff, Cedar Junction, Elm Grove, Gray Haven, Pleasantville, Maple Falls, Willow Creek, Rainier Bay, Puget Point, North Harbor and Ferryport put up the history's
   buildings first, so that what stands on the streets is placed among them, and `make streets` then builds the same ones and
   hangs the signs (`Town.signs`, `Town.rays`, `Town.leaves`, `Town.palms`, `Town.springs`, `Town.neon`, `Town.rock`).
5. **The entrances.** In a town whose `Town.entries` is set, each building's door is flush with its
   front, up a stoop, in a recess or behind a porch (`Building.entry`, `src/streetdoors.ts`). Each type lists the entrances it
   was given and in which years (`BuildingType.entries`). The crews go in the same way as the residents, by a way in
   that the city file keeps with the door (`src/doorway.ts` `DoorWay`). They walk up the steps with what they carry,
   and a load on wheels or on its own legs goes up a metal ramp, which a crew mate brings out of the door and lays over the
   steps while the driver opens the truck, and takes back in after the last load (`rampAt` in `src/doorway.ts`). A flatbed's
   forklift only uses a door on the ground. `test/doorways.ts` checks that
   nothing stands in the way in, and that every door stands in a wall. A business that takes pallets keeps wide doors level with the
   pavement. A corner building's service door, on its side wall, is the one that street's deliveries use
   (`sideDoorSpot` in `src/citykit.ts`), unless a front door there is nearer the truck.
6. **The commands.** `make streets ARGS=coastal-fogcrest` rebuilds the fronts of every
   block that `streetBlock` (`tools/streethistory.ts`) accepts, over any edits made by hand. The next item says which those are. Then refit the doors and the
   tractors' turns ("Authoring", steps 4 and 5). `make view VIEW='bldgs types=walkup n=5'`
   shows a row of one type (`tools/view/street.ts`).
7. **Blocks that are not square.** A square block is built when it has no site and is not the plaza. A block of
   another shape is built too, round its site if it has one other than an interchange. (New Harbor City's sides are all straight, and the tool has not been run on curved ones.) Each of its buildings carries a frame of its
   own (`at`) turned to the side it faces, and its door keeps the block's own side. No building crosses the block's edge: at a sharp
   corner it is built shallower, or else narrower. Buildings that would still cross the edge, overlap at a corner, or stand
   on the site, are left out, and the tool reports how many had no room.
8. **Blocks on a slope.** A hill town's file lists the lots of its sloped blocks, and each lot is level with its pavement. The fronts there
   are cut from the unbroken runs of lots, no building is deeper than its lot, and a gap stays open where the path of a house on the
   hill comes down to the street. Each building stands at the height of the ground just behind its pavement (`recipeLift` in `src/city.ts`).
   What stands off the lots stays: the houses on the hill, their paths and the trees (`hyClears`).

## Hill towns

A hill town is a city whose ground climbs. Its city file is format 2, each of its junctions
carries a height, and its streets and level blocks take their heights from the junctions. Its
sloped blocks take theirs from the file's baked height field. Millbrook (`brick-millbrook`),
Ravensgate (`victorian-ravensgate`), Dry Gulch (`desert-dry-gulch`), Ferryport (`port-ferryport`),
Cedar Junction (`mainstreet-cedar-junction`), Maple Falls (`mainstreet-maple-falls`), Twin Peaks
Bay (`coastal-twin-peaks-bay`), Brickport (`brick-brickport`), Red Rock (`desert-red-rock`), Willow
Creek (`mainstreet-willow-creek`) and Seacliff (`coastal-seacliff`) are the hill towns.
"Editing a hill town" says how one is changed. Every
format-1 city is flat, and it is drawn, driven and filmed exactly as it was before hill towns
existed.

### Millbrook

Millbrook is a terraced hill: level contour streets stepped up a hill to a summit plaza, with
climbing streets between them. Its parts are these.

1. **Rings** are the level contour streets round the summit. The top one, Crown St at 38 m, is a
   box of four straight streets round the plaza, about 97 m on a side. Each ring below it is a
   twelve-sided polygon of straight streets, and from the top they are Fourth Terrace at 30 m,
   Third Terrace at 22 m, Second Terrace at 14 m, First Terrace at 7 m and Hillfoot Rd at 0.
   Every side of a ring is parallel to the same side of the rings above and below it.
   The summit stands south-east of the town's middle, so the rings lie closer on the steep
   south-east flank than on the gentle north-west one. The band from Crown St to Fourth Terrace
   is 72 to 84 m deep, just deep enough for its two rows and the bank between them. Below it the bands are
   about 67 to 72 m apart on the steep flank and 85 to 110 m on the gentle one, and on the two sides facing west-north-west and north-north-west they are staggered by
   10 m, wide and narrow in turn. The stagger can be no larger: a connector meets a ring at no
   less than 60°, which holds neighbouring sides of a band within about 1.15 of
   each other, and the step from the steep flank to the gentle one already takes most of that.
2. **Connectors** are the streets that climb from one ring to the next. One leaves every bend of
   every ring, and a long side is split by more, square to it. The steepest, Alder Rise and Beech
   Rise from Second Terrace to Fourth Terrace, climb at 19.4%, under the hill towns' limit of 25%
   (`HILL_GRADE`).
3. **Tier blocks** lie between two rings, each a **bank**: a grass slope between two rows of lots.
   The upper row fronts the upper ring and the lower row the lower ring, both 12 to 20 m deep and
   standing level at their street's height. The lower row is two storeys high (a shop two or three)
   and marked `back` in the file, so no truck stops at it and it has no doors. **Bank houses**
   stand on the slope between the rows, 2.5 m or more apart, each facing downhill on a stone
   foundation storey: its floor just over the highest ground under it, and the foundation down to
   the slope, a walk-out storey with windows and a door on its downhill front where it is a storey
   high. The house's own door is on its uphill back, at the ground there (`DRAW.hillHouse` in
   `src/city.ts`). `test/hilltowns.ts` holds every foundation to its ground. The land between the rows is the height field: level within 2.83 m of
   each lot's open area and each pavement's back, and free between them, seeded with
   relief, at no more than 1:1.5 (`FIELD_STEEP`). Trees stand on its free land in clumps,
   more in hollows, 3 m or more from the lots and 5 m from pavement backs. Every tree stands 1.5 m or more from
   every bank house. A block whose upper faces are too short for a row keeps its lower row as its
   front. Every tier block has rows. Over the shelf the block above it (-4,2) is too shallow for
   them, and its rows stand on its flanks beside the shelf. The town has no retaining wall.
4. **The foot** is level, from Hillfoot Rd out to the rim. Its blocks hold the town's docks,
   garages, stands and a Ryder lot, each on a plateau.
5. **The shelf** is a level loop at First Terrace's height on the west flank, holding a second
   Ryder lot above the foot.
6. **The plaza** is the block inside Crown St. The tier blocks just below Crown St have lots of 4
   to 7 floors.

The rim, the gate streets and the land outside them stay at 0, and the 13 gates keep the ids,
places and directions they had before the town was redrawn, so every road map meets Millbrook as it
met the flat town. The town has no river, no sea and no park block. No junction may stand above
`HILL_PEAK` (70 m). The blimp and the balloon fly higher over a hill town by its highest ground,
its highest junction or field sample (`Ground.peak`, read in `src/ambient.ts`), and `test/hilltowns.ts` fails a town whose tallest roof comes within 10 m of
the blimp's underside.

### Ravensgate

Ravensgate is a crag over its river: a rock rising south of the river to a level esplanade along
its crest, with a castle on the rock at its east end and a flank stepping down to the south.
Its parts are these.

1. **The north bank** is level at 0, the river's quays and the wharves beyond them. The steam
   brewery, the town's only site, stands on a wharf block.
2. **The crest** runs east and west along the top of the rock. Castle Hill climbs to it from the
   west rim, the Esplanade runs level along it at 30 m with shops on both sides, and Castle Wynd
   comes down from its east end to Hanover Square's line.
3. **Undercliff** runs level at 8 m along the foot of the rock face, with a row of shops on its
   rock side. At Gate Wynd it turns down to South Quay, clear of the keep's rock.
4. **The columns** climb from the north bank over the rock where the crest is low enough, and the
   wynds farther east climb only from the crest south. The west columns cross the river by
   bridges.
5. **The south flank** steps down from the crest in level rows at 22, 14 and 7 m to Victoria Road
   at the foot, and the foot is level at 0 out to the rim. Downtown is the foot's blocks between
   Victoria Road and Queen Street, with the town's grand buildings, and two of its
   crossroads keep semaphores (`tools/vicjunctions.ts`).
6. **The keep** stands on a level round of land on the rock at 36 m, held level by the field and
   ringed by a slope no steeper than the field allows. The castle is a curtain wall with round towers, a gatehouse facing the
   Esplanade's east end, and a square keep with corner turrets and a flag
   (`src_world/designs/themes/victorian-buildings-town.ts` vicKeep).
7. **The castle's block** is left a crag: it has sparser trees than elsewhere, and rocks lie on its steeps.
8. **The Shambles** is the protected quarter, east of the street Shambles between Castle Hill and
   Victoria Road. Four lanes cut its long block into small ones, and its south-west block is the
   market place. The lanes are ordinary streets tagged `scenic`, since a hill town
   has no `lane`, and no trees stand on them.
9. **The station** takes one wharf block between Moor Lane and Fish Street.

The town's history (`docs/histories/ravensgate.md`) decides what stands on its lots.
`tools/ravenstown.ts` holds its quarters, booms, storey limits and mixes of types.

Every block between two heights is a tier block, as in Millbrook, with its rows on its level faces
at its highest and lowest heights and bank houses on the slope between. The rock between
Undercliff and the Esplanade is one block 600 m long, which the stream builds from its centroid's
chunk wherever it reaches near the truck (README, `CityGraph.homesOver`). The town has 184
junctions, 314 streets and 131 blocks, 9 of them the river's. Its 29 tier blocks hold 476 lots,
every one of its 122 land blocks is delivered to, and its steepest street climbs at 18.9%.

### Dry Gulch

Dry Gulch is a mesa over a desert town: a flat-topped rock 70 m high east of the town's middle,
its sides a red rock face, and round it a foot of level rows climbing to 18 m. Its parts are these.

1. **The top** is a level grid of 12 blocks at 70 m. Downtown is its middle and the rest is shops,
   with a grocery for the tractor-trailer's pallets.
2. **The rock face** is one tier block with no lots between the ring street at the mesa's foot and
   the top. The field holds the top level 25 m out past its edge streets and falls from there as
   steeply as 2.4 in 1, past `FIELD_STEEP` and under `CLIFF_STEEP` (`src/ground.ts`). The scene draws a triangle steeper than
   `FIELD_STEEP` as bare rock in the style's `rock` colour, red for the desert. The block is a
   crag with no field trees, and rocks lie on its slopes gentler than `FIELD_STEEP`.
3. **The Mesa Road** is the one way up. It leaves the ring street's west side, climbs a ledge along
   the west face, turns along the north face and comes out on the top.
4. **The foot** is level rows at 0 to 18 m, with climbing streets between them, as tier blocks
   with rows on their level faces and bank houses on the slopes. Three of them hold groceries at
   the kerb. The south strip is level at 0 and holds the Ryder lot, six docks, two container yards
   and three big-box stores.
5. **The rim** stands at the rows' heights on the west and east, and falls to 0 at each gate and
   along the north and south rims. The countryside ring meets a raised rim at its height and
   eases down from it, as "The height model" item 6 says.

The town has 221 junctions, 379 streets and 159 blocks. Its 97 tier blocks hold 1,278 lots, all 156
blocks delivered to in its flat twin are delivered to, every one of them by a tractor-trailer, and
its steepest street climbs at 18.8%.

### Ferryport

Ferryport is a port on rolling hills: today's street grid, gates and blocks, with heights at its
junctions. Its parts are these.

1. **The hills** are Lookout Hill and Chapel Hill, 48 m high and 300 m apart on the town's north
   side with a saddle between them, and Gull Hill and Signal Hill, two 24 m knolls west and east
   of the low ground behind the quays. Each hill is a square crown whose flanks fall one 6 m step
   a block, square to the grid, so a flank's rows and columns are level and its blocks keep level
   faces for their lots and stops.
2. **The steps** are 6 m, the most a 60 m street climbs at `HILL_GRADE` once its vertical curves
   are taken (`maxRise` in `src/ground.ts`), and each street is level or climbs one step.
3. **The held ground** is at 0: the gates, every junction within a block of the rim, and the land
   within a block past 100 m of the shore. The rim is held a block deep because the town's
   outline is ragged, and where it leaves a gap in the outer row the ring meets the edge only at 0.
   The held ground bounds the hills: the town is 18 to 19 blocks deep from the north rim to the
   shore, so its middle can climb 8 steps.
4. **The blocks** on a slope are tier blocks. Ferryport's blocks are 42 m deep, too shallow for two
   rows of lots and a bank, so most have one row, on their lower faces, and bank houses above it.
   A facility whose site would stand off a plateau is drawn again for one at the kerb, and a block
   with none turns commercial or residential.
5. **The footings** are plain stone under the downhill ends of the history's buildings, many of
   which stand off the lots on climbing streets. `footingOf` in `src/city.ts` draws one wherever
   the ground falls more than `FOOTING_MIN` below a building's base. Each front door is where the
   pavement meets the floor, within 0.3 m, and `test/hilltowns.ts` checks it. A front too wide for its
   street's climb stands as two buildings, each with its floor at its own middle, so that the street buries
   no front by more than the test's `FRONT_BURY`. The hill may stand higher behind a building, below its roof.
6. **The dressing** (`src_world/designs/dress/port-ferryport.ts`) is what ships lend to walls (`fypFront`), chosen so that two
   fronts side by side differ. The eight landmarks stand where `FYP_MARKS` lists them: two striped harbour lights, one
   behind the other as seen from the sea, five signal masts and a retired ferry that is a cafe. The Pilots' Landing is a
   quarter behind the middle quays that keeps its red and tar-black walls, and its charter is in
   `docs/histories/ferryport.md`.

The town has 549 junctions, 1,035 streets and 487 blocks. Its 370 tier blocks hold 1,004 lots, all
487 blocks delivered to in its flat twin are delivered to, 479 of them by a tractor-trailer, and
its steepest street climbs at 21.9%.

### Cedar Junction

Cedar Junction is a main-street town on two hills, joined by winding roads that turn back on
themselves as they climb. Its parts are these.

1. **The foot** is a band of blocks along the west, south and east edges. Its streets wander up to 30 m off their grid, and it holds the docks, yards and
   big-box stores. The rows nearest the north rim, the south row and the land along the north rim
   are at 0.
2. **The level grids** are seven small street grids, each at one height. The village
   stands on Cedar Hill at 60 m and the crown on Lookout Hill at 53 m. The saddle lies between the
   hills at 24 m, and the other four stand on their flanks.
3. **The winding roads** are 17 roads between the grids and the foot, each a line of
   corners rounded into arcs of 23 m or more, which a tractor-trailer takes.
4. **The hillsides** are the sloped blocks between the roads. Trees and bank houses stand on them,
   the houses along the roads' pavements. Their banks may be as steep as 1:1.
   Every house on a lot or a hillside has a path from its door to the pavement or to a neighbour's
   path. `tools/housepaths.ts` routes the paths, and `src/housepath.ts` draws them.
5. **The dressing** (`src_world/designs/dress/mainstreet-cedar-junction.ts`) is boards, log posts and railway paint. A plain works,
   dock or warehouse wears boards and braces, with a roof and a painted railway herald chosen so that two side by
   side differ. Shops carry station boards and signs on log arms with twelve emblems, and doors have railway hand
   lanterns. The nine landmarks stand where `CDJ_MARKS` lists them: five railway water towers, a fire
   lookout on each hill, and two old engines under shelters. The Old Junction is a quarter in the railways' colours
   in the saddle and on the shelf west of the village, and its charter is in `docs/histories/cedar-junction.md`.

The town has 296 nodes, joints included, 402 streets and 107 blocks, and all 107 blocks are
delivered to.

### Maple Falls

Maple Falls is an upper town and a lower town with a river falling 70 m between them over a rock
escarpment. Its parts are these.

1. **The upper town** climbs from the north gates by Main Hill, whose bowed cross streets stand at
   14, 28, 42 and 56 m, to a mill pond at 70 m. The courthouse stands on an island in the pond,
   which three bridges cross. West of the pond the land dips to a saddle at 57 m and climbs to a
   crown at 68 m with the water tower, and east of it a shelf stands at 48 m.
2. **The escarpment** is one block between Cliff Street at the top and
   Falls Street at the foot. Its rock climbs as steeply as 2.5 in 1 in the town's cliff zone, over
   a scree with trees on it. Two rows of shops stand at its foot and leave the view of
   the falls open between them.
3. **The falls** drop 28, 12 and 29 m down to a plunge pool. Cliff Street bridges the
   river at their brink and Falls Street bridges the pool. "Raised rivers and waterfalls" describes
   the recipe.
4. **The two ways up the rock** are winding roads: Switchback Road turns back on itself up the west
   end, and Ledge Road crosses the east face on a ledge.
5. **The lower town** stands at 0 on both sides of the river, which bends twice on its way to the
   south rim. Its Main Street runs straight at the falls. A hill on the west stands at 26 m and a
   knoll on the east at 32 m.
6. **The freight** starts near the falls, so that the truck is often in sight of them. The Ryder lot
   and three farm stands are by the plunge pool and the brink, and a warehouse by the
   mill pond sends pallets both along the hilltop and down the two roads.
7. **The dressing** (`src_world/designs/dress/mainstreet-maple-falls.ts`) is rubble, dark boards and steep roofs. A plain works, dock
   or warehouse stands on a foot of rubble under one of seven roofs, chosen so that two side by side differ. Shops carry
   carved boards and lanterns with the town's emblems (`mpfFront`). The eight landmarks stand where `MPF_MARKS` lists
   them: three lookouts, three clock chalets and two old mills with a wheel. The Old Race is a quarter of mills below
   the west end of the escarpment, and its charter is in `docs/histories/maple-falls.md`.

`mpMaple` gives two in five of the hillsides' broad trees a fixed red or gold colour, which they keep
in every season. The town has 294 nodes, joints included, 405 streets and 112 blocks. All but seven
blocks are delivered to: the pond and river's six and the courthouse's island. Its steepest street
climbs at 24.9%.

### Twin Peaks Bay

Twin Peaks Bay is a coastal town on two steep peaks that stand side by side over the sea, its streets
lined with touching houses in tile, tin and ships' paint. Its parts are these.

1. **The peaks** are West Peak at 70 m and East Peak at 65 m, each with one level block as its
   crown, and a saddle at 34 m between them. Their contours are square to the street grid, so on a
   flank either the rows or the columns are level and every block keeps a level face. A park with a
   white view tower (`viewTower` in `src/decor.ts`) fills West Peak's crown, and low offices stand on
   East Peak's.
2. **The row houses** stand in two kinds. On a level street each lot holds a row of two or three
   (`lotBuilding`'s use `row`). Up a climbing street runs a stepped row, each house a step above the one below it, on its own foundation, with steps
   from the pavement to its door. Runs of 6 houses have gaps between them for the paths
   of the bank houses behind.
3. **The northern bench** is level at 17 m between two knolls at 31 m. It holds the Ryder lot and
   four warehouses.
4. **The waterfront** is level at 0 along the shore. It holds the docks, and downtown starts there
   and climbs the lowest slope. Its towers are tallest on the level, and lower beside
   Saddle St, which looks down between them to the bay.
5. **The shopping streets** are Ivy St across the saddle's south side and two blocks of
   Marina Ave. Shops also stand in about half of the saddle's blocks.
6. **The parks** are West Peak's crown and three other level blocks. Each has a pavilion
   on every street, where the truck delivers.
7. **The cable lines** run straight down Powder St, Saddle St and Signal St, each from
   the bench to the shore. A cable car turns round on the level street at each end.
8. **Serpentine St** is a winding road down the bay side of West Peak, with six bends of
   25 m radius. Low flowers fill the land between its bends. Bank houses and the hillside's trees
   keep about 30 m off it, so they do not hide it from below. Its streets carry the `scenic`
   tag, which halves their cost to the route planner.
9. **The dressing** (`src_world/designs/dress/coastal-twin-peaks-bay.ts`) is what the ships left over. A plain works,
   dock or warehouse wears ribbed iron in ships' paint, with a roof and a painted picture chosen so that two
   side by side differ. Shops carry tiled boards and iron-armed signs with twelve emblems, and doors have
   bulkhead lanterns (`tpkFront`). The five landmarks stand where `TPK_MARKS` lists them: two tiled clock
   towers, the upper stations of two lifts, and a round lookout.

A block beside a crown has its stops on the crown's street alone: its lots on lower streets are marked
`back`, so a truck that serves it climbs to the top.

The town has 231 nodes, joints included, 408 streets and 178 blocks. Its 128 sloped blocks hold 1,511
lots and 1,892 stepped houses, all 178 blocks are delivered to, every one of them by a
tractor-trailer, and its steepest street climbs at 24.9%.

### Brickport

Brickport is a brick town in a river gorge, with a neighbourhood on the hill at each side of the river.
Its parts are these.

1. **The river** falls 36 m from a mill pond to a basin at 0. Six cross streets bridge it,
   and it drops 12 m over a weir between the first and second, the third and fourth, and the fifth and
   sixth. The three weirs are stepped in one, two and three drops. "Raised rivers and
   waterfalls" describes the recipe. River St and Mill St run down the two banks.
2. **The north slope** climbs from the north gates to the mill pond by level cross streets at 12, 24
   and 36 m.
3. **The neighbourhoods** are small street grids. The West Bluff stands at 60 m, with its southern
   street at 50 m, and the East Heights at 46 m. Each has a park and a warehouse.
4. **The winding roads** are 20 roads. Nineteen climb to the neighbourhoods and the two small
   hills, and Woodland Road crosses the woods north of the West Bluff. Trees and bank houses stand on the
   slopes between them, with more trees on the four slopes that face the river.
5. **The lower town** lies level round the basin and holds most of the docks, the yards and the big-box
   stores. Kiln Hill stands at 28 m in its east and Brickyard Hill at 16 m in its west.
6. **The scenic streets** (`bpScenic`) are the winding roads, the bank streets from the mill pond to the
   basin and the bridges above it. They carry the `scenic` tag, so the truck is often in sight of the
   weirs.

The town has 278 nodes, joints included, 406 streets and 129 blocks. All but eleven blocks are
delivered to, every one of them by a tractor-trailer. The eleven are the river's four stretches of
water, its three weirs and four hillsides with no lots. The steepest street climbs at 24.2%.

### Red Rock

Red Rock is a low desert town laid out round five sites for red buttes, with streets that climb to
each butte and stop square at its foot. Its parts are these.

1. **The lattice** is fourteen rows and fourteen columns, whose junctions a seeded
   warp moves up to 13 m off the grid. The outer two lines on every side are at 0, and the rim's
   junctions stand where the gates need them.
2. **The buttes** are the Anvil and Kettle Rock, ringed by streets at 30 m, and Loaf Rock,
   the Candles and Old Thumb, ringed at 15 m. Each stands in one level block, made by leaving out a
   junction and its four streets. Eight streets ring the block and four end at it. Shops line the ring,
   with a gap of 30 m opposite each street that ends there, and everything else keeps 70 m off
   the block's middle. The plan holds the land for the rock, and the dressing draws it ("Red Rock's
   dressing").
3. **The terraces** fall 15 m for each lattice step out from a ring. Canyon Road crests at 30 m between
   Arch St and Window St, where two strips along it are kept clear for rock walls. Eighteen climbing streets are left out, which makes longer blocks.
4. **The arch's feet** are two strips beside Arch St at z 240, kept clear for a rock
   arch over the street.
5. **The freight** stands on the level land along the rims, dealt to the town's four corners so that
   its loads cross the town. The north-west has room for three sites and the south for nineteen.
6. **The cuts** hold the town's triangles down. It has 37% of the trees the rules draft, and at most
   4 car parks a block with one or two cars in each. Red earth with
   boulders and a tree takes the place of every other car park, and a butte's block is bare red earth.

The six streets that lead between the rocks and under the arch carry the `scenic` tag.
Red Rock had a freeway until it became a hill town, so its gate `g0` is an ordinary gate and road r5
arrives by an ordinary road.

The town has 204 junctions, 339 streets and 136 blocks. Its 59 hand-lotted blocks, the sloped ones and
the buttes', hold 1,110 lots, all 136 blocks are delivered to, every one of them by a tractor-trailer,
and its steepest street climbs at 21.5%.

### Willow Creek

Willow Creek is a low town wrapped round a creek that winds through its middle. Its parts are these.

1. **The streets** are a bent grid of 15 rows and 15 columns, with 11 streets
   left out to merge pairs of blocks. The rows stand on three level terraces at 6, 3 and 0 m,
   and the town's sides slope down to the rim.
2. **The creek** runs down the strip of ten blocks between West Bank Road and East Bank Road, from Pond St
   to Boathouse St, and ends in Willow Lake. It is ten straight reaches that meet under ten bridges, drawn as creeks, as "Raised rivers and waterfalls" describes. Each block carries the
   `field` mark, so its banks are the height field's, and has no lots and takes no deliveries.
3. **The drops** are the riffles between Riffle St and Stepping St, three of 0.9 m, and the mill weir
   between Weir St and Miller St, one of 2.5 m. The land beside the weir is held level for a mill.
   Each riffle is a recipe of its own (`wcPieces`), since a `falls` recipe draws the water between its
   drops white.
4. **Downtown** lies on both sides of the creek's middle, and shops line the bank roads
   elsewhere. The freight sites and the parks stand on plateaus near the creek.
5. **The scenic streets** (`wcScenic`) are the two bank roads and the ten bridges, which carry the
   `scenic` tag.

The town has 238 nodes, 422 streets and 185 blocks. All but fifteen blocks are delivered to, every one
of them by a tractor-trailer. The fifteen are the creek's ten, the lake and four hillsides with no lots.
The steepest street climbs at 8.0%.

### Seacliff

Seacliff is a coastal town on a headland, with its shore road along the top of the sea cliffs. Its parts are these.

1. **The heights** are five contours. The town climbs from level land in the north and the
   south to the headland at 62 m, and from the valley in its middle to the headland in the west and a hill
   at 50 m in the east. The streets are a grid, and a junction stands at the lower of its column's and its
   row's heights, so every block keeps a level face.
2. **The shore road** runs the length of the west edge. North Strand and Harbour Strand are its level
   ends, beside beaches. North Corniche and South Corniche are winding roads that climb from them to
   Lighthouse Rd, which is level along the headland's top. The corniches and Lighthouse Rd carry the
   `scenic` tag.
3. **The sea cliffs** stand below the corniches and Lighthouse Rd. "Sea cliffs" describes them.
4. **The cable line** runs the whole length of Market Ave, over the hill. A cable car turns
   round on the level street at each end.
5. **The shopping streets** are Valley Ave, Market Ave and parts of Beacon St and Net St. A block
   holds at most 16 shops and 6 car parks, and lawns with trees fill the rest of it.
6. **The freight** stands on the level land at both feet of the hill, so the truck's loads go over it. Homes
   take deliveries only on blocks that reach 50 m.
7. **The parks** are the headland's block beside Lighthouse Rd and the valley's middle block.
8. **The dressing** (`src_world/designs/dress/coastal-seacliff.ts`) is whitewash, vaults and blue trim. A plain works, dock or
   warehouse is washed white, with one of seven roofs and six fronts chosen so that two side by side differ. Shops carry
   tiled boards and signs on iron arms with twelve emblems, and doors have sea lanterns (`sclFront`). Its 42 bell
   towers stand where `SCL_BELLS` lists them. The Old Harbour is a quarter of brown stone below the white streets, and
   its charter is in `docs/histories/seacliff.md`.

The town has 206 junctions, 12 joints, 384 streets and 167 blocks, 84 of them sloped with 1,060 lots. All
167 are delivered to, every one of them by a tractor-trailer, and the steepest street climbs at 24.8%.

### Sea cliffs

Where a hill town's shore road stands 1 m or more over the sea's datum, the land ends at the pavement's back in
a cliff (`src/seacliff.ts`). Seacliff is the one town with such a road.

1. `seaCliff` cuts the shore (`CityPlan.shore`) into columns about 6 m apart, and each holds its profile from
   the pavement down to its foot under the water. Two neighbouring panels share a column, so no gap opens
   between them.
2. The face is nine beds of rock that rise and fall along the shore, in buttresses and gullies, with ledges,
   scrub and rocks at the foot. A beach beside the cliff narrows to the cliff's foot.
3. A white wall runs along the top on the pavement's back, where the rail or quay railing of another road
   stands. The wall is an obstacle to people on the pavement.
4. The surf follows the cliff's foot, boats keep 34 m off the shore line, jet skis keep to the beaches, and
   the gulls over the shore fly above the road (`src/sealife.ts`, `src/crowd.ts`).
5. The camera's floor over the sea beside the cliff is the road's height, and it falls to the sea's between 14
   and 50 m out (`cliffFloor`).
6. The field beyond the shore road stands at the road's own height, because nothing draws
   it there and samples at the sea's height would bound the slope behind the road.

### Winding roads

A **winding road** is a chain of streets, straights and arcs, that meet at **joints**. A joint
(`CNode.joint` in `src/citygraph.ts`) is a node with two streets, at least one of them an arc, that
run on into each other in line. It has no plate, mouth, crosswalk, signal or stop sign.

1. The whole chain has one height profile, from the junction at one end to the junction at the
   other (`roadChains` in `src/ground.ts`), so its grade runs on through the bends.
2. A climbing arc is drawn by `buildCurve` (`src/citystreets.ts`) in short pieces that follow both
   the bend and the profile.
3. `guardRails` puts a steel rail along the back of a pavement where the land past it falls away.
4. A route runs through a joint with no turn (`src/route.ts`). A vehicle keeps to its lane, and a
   tractor-trailer runs toward the outside of each bend (`WIDE_BEND`), so its trailer, which cuts
   inside its path, stays off the centre line and the pavement.

### The height model

The ground's height is the **datum**, the height that is 0 in a flat city: the road's surface on a
street or junction, a lot's door base on its lot, and the block's base elsewhere in a block.
Everything placed at a fixed height in a flat city (0.02 m on the road, `CURB_H` on the pavement,
`LOT_TOP` on a lot) is an offset added to the datum. The comment at the top of `src/ground.ts`
gives the model in full, and its parts are these.

1. A junction is flat at its height over its whole plate. Its height is `y` in the file, 0 when
   the node has none.
2. A street is flat out to each junction's mouth, and between the mouths it eases from one height
   to the other. Each end of the ease is a parabolic vertical curve, and between them the street
   climbs at a straight grade, which is its steepest. A curve is `VERT_CURVE` long where it fits,
   and longer on a steep grade, so that none bends tighter than `VERT_RADIUS` (`easeOf`). A street
   is flat across its width.
3. A lot's open area is level at its **door base**, which is its face's height: every lot fronts
   a level face, and every door stands level with the pavement in front of it. On a sloped block
   the ground along the walls of the lot's building lies at most `BURY_MAX` over its base and at most
   `WALL_GAP` under it (`tools/hilltown.ts`). A building with a history may be buried deeper: its front
   by `FRONT_BURY`, and each other wall by `STOREY_BURY` for each of its storeys (`test/hilltowns.ts`).
   Where it has a footing, `WALL_GAP` is measured from the footing's foot.
4. In a block whose junctions share one height the ground is the **block base**, that height.
   Every other land block is **sloped** (`Ground.sloped`), and its ground is the height field's:
   a grid of heights 2 m apart, each cell cut from (X, Z) to (X + 2, Z + 2) into two flat
   triangles. `Ground.at` answers that drawn surface.
5. A park block is level at its base like any other level block, and a sloped one would be the
   field's.
6. The countryside ring rises from the town's rim into hills 6 to 16 m high and falls back to 0
   at `LAND_SEAM` (`src/country.ts`), where the country road's land begins. It stays at 0 along
   each gate's road and each river mouth. Where the town's edge stands above 0, as Dry Gulch's
   does, the ring starts at the edge's height and eases down from it, and the ring's ground is the
   higher of that slope and its hills (`HillGround.ring`).
7. Off a hill town on the sea, the ring is held at 0 within `COAST_HOLD` of the sea and rises to
   its full height by `COAST_FULL` inland (`src/ground.ts`, from `coastIn` in `src/outline.ts`).
   The town keeps its own ground at 0 within 100 m of the shore line, except above sea cliffs
   (`test/hilltowns.ts`).

A hill town may have cable car streets. It has no freeway, elevated line or monorail, and
`src/cityfile.ts` refuses a format-2 file that has one. A cable car's streets are straight, because a
curved street is drawn without tracks, and each leads straight on into the next.

### The ground lookup

Each plan holds one height object, `CityPlan.ground`. A format-1 city's is `FLAT`, whose every
answer is 0, and a hill town's is a `HillGround`. The journey, the chunk builder, street life and
the camera all read the plan's object, so a headless run and a drawn one see the same ground.
`Ground.at(x, z)` answers the datum anywhere in the city's land from the city file's data alone,
through a 60 m tile index built once with the plan. It holds the decoded height field
(`Ground.grid`, about 1 MB), keeps no cache and makes no object. A caller with a frame of its own reads a cheaper answer: a street's profile or a
face's pavement. Code that reads the ground tests `ground.flat` first, and on a flat
plan it takes the path it took before hill towns existed.

### How heights reach the scene

A height reaches what is drawn and what moves through four mechanisms.

1. A chunk's geometry is lifted only in `inFrame` and `buildNode` (`src/city.ts`). A part's frame
   (`Frame2` in `src/placed.ts`) carries a rigid lift (`oy`) or a per-vertex drape, and `inFrame`
   applies it to the batches, the ink, the lamp sites and the sign, marquee and plate quads the
   part wrote. A climbing street's part is cut where its profile bends (`Batch.splitFrom`) and
   draped by the profile, so the parked cars, furniture and lamps it draws are draped with it and
   lifted once. A junction is lifted by its height and a site by its plateau. A block's recipe is
   lifted by the ground under it; on a sloped block a building stands at its face's datum, a tree
   is let down `TREE_SINK` times the slope, and a hill house stands at its foundation's foot. A
   block is drawn with its home tile's chunk, but on an **open hillside**, a sloped block
   `HILLSIDE_SPAN` or longer, each tree, rock and hill house is drawn with the chunk of the tile it
   stands in (`hillsideItems`), so no one chunk carries a whole hill.
2. The height field (`fieldGround`, in a chunk stage of its own) and the countryside ring are
   drawn as triangles over a grid, and their ground is that same surface, so what stands on them
   stands on what is drawn.
3. A route's `Path` knows its height (`Path.yAt`). The truck, the second truck and traffic take
   their height and pitch from their paths, and traffic also rolls to the ground's slope across
   it. A trailer pitches about its kingpin, to the ground under its tandem (`Truck.standOn`).
   People, vignettes and clowns are drawn as on flat ground and lifted part by part by the ground
   under each part (`FaceDrape` in `src/ground.ts`, the drape in `src/figure.ts`).
4. The director's occlusion map (`src/occlusion.ts`) holds the ground of each 2 m cell, so a hill
   hides what lies behind it. What hangs over the ground is kept apart from it ("Overhead pieces").
   The camera stays 1.2 m above the ground everywhere in a hill town,
   and a moving camera starts to climb before it reaches a terrace's edge (`confine` in
   `src/longday.ts`). The director drops a road shot whose camera would stand over raised ground
   (`raisedAt` in `src/director.ts`). The fog, the rain, the lamps' pools and the director's shots
   measure from the ground under their subject.

### Raised rivers and waterfalls

A water block's river stands 1.5 m below the block's base, the height of its lowest junction, and
its quay walls rise to the streets round it (`buildRiver` in `src/city.ts`). A river at base 0 is
drawn as a flat city's is. A river above 0 runs to a waterfall, so it carries no boats, and its
water ripples downstream in the waterfall's own material.

A **waterfall** is one recipe, `falls`, in the contents of the sloped block it runs down
(`src/falls.ts`):

```ts
{ k: "falls", at: [x, z, yaw], prof: [z0, y0, w0, z1, y1, w1, /* ... */] }
```

1. `at` is the middle of the lip in world metres, and the heading. Downstream is world
   `(sin yaw, cos yaw)`: yaw 0 falls toward +z, south, and yaw `Math.PI / 2` toward +x, east. In the
   recipe's frame +z is downstream and +x is on the left of someone looking downstream.
2. `prof` is the water's surface from upstream to downstream, as triples: metres downstream of the
   lip (negative above it), the surface's height above the town's datum, and the water's width. The
   heights are absolute, so the recipe is never lifted. A piece steeper than about
   30 degrees is white falling water, and a level one is river, foaming below a fall.
3. The height field lies at least 0.7 m below the surface (`test/hilltowns.ts`). Level water is drawn
   out to its bank, up to 8 m past its width on each side.
4. `rocks`, optional, is `[x, z, r, ...]`: outcrops of radius `r` in the recipe's frame that split the
   falling water. Without it each drop of `FL_SPLIT` or more gets one to three. `[]` means none.
5. `lights`, optional, is `[x, z, colour, ...]`: floodlights, which light the water after dark.
   Without it a warm white pair stands at the foot of each such drop. `[]` means none, and the water
   is then as dark as the night.
6. `boulders`, optional, is `[x, z, r, ...]`: stones standing in the level water. Without it a few
   stand in the pool and above the lip. `[]` means none.
7. `creek: true`, optional, makes it a creek, as below.

The land within a few metres of the water is drawn as wet rock (`fallsNear`). A street that the water
runs under is a bridge where the falls' block lies on one side of it and water on the other
(`fallsUnder`). The whole waterfall is drawn by the chunk of the tile its lip stands in. In
clear weather its water fogs as the rock round it does, and in thick weather it is seen further off
than the streets are, to `FL_GONE` metres or twice the fog's reach, whichever is nearer. `fallsHomes`
keeps its chunk in the scene that far, with the chunks of the rock face `FL_FLANK` tiles to each side.
A raised river's water fogs as the streets do.
A town with a waterfall is also loaded further round the truck than the others, and its haze starts
later (`FALLS_RADIUS` and `FALLS_HAZE` in `src/longday.ts`).

A **creek** is a `falls` recipe with `creek: true`, for a small stream between grass banks:

```ts
{ k: "falls", at: [x, z, yaw], prof: [-50, 2.8, 12, 50, 2.8, 12], creek: true }
```

Its banks keep the block's grass, its water fogs as the streets do, and the town loads no further and is
no clearer than one without a waterfall. It has only the rocks, lights and boulders its recipe lists, and
its water is not lit by those lights. A level reach is one mesh, with a row of vertices every
`FL_CREEK_ROW` metres. `at` is the middle of the reach, whose tile draws the whole of it. Its block is
sloped, or marked `field` in the city file. The field holds its channel as it does a waterfall's. A bank steeper than
`FIELD_STEEP` is drawn as rock.

`make view VIEW=waterfall` shows one on stand-in rock by day, at dusk, at night and in snow
(`tools/view/falls.ts`), and `test/falls.ts` checks the recipe.

### Stops on level ground

Every stop stands on level ground, so the truck, its crew and every chore work in the truck's
frame as they do in a flat town, and the truck's grade at a stop is exactly 0. `stopGoals` in
`src/journey.ts` chooses each stop's goal faces. In a hill town it keeps only a face whose
junctions share a height and that holds the whole stopped footprint (the ramp room or lift gate,
the trailer, and a swap's spare), and the usual cascade of goal classes then runs on those faces
alone. In a block whose file lists its lots, the truck stops only on the faces those lots front,
and only where its stop there holds: its ramp room or body reaches back no further than the start
of the face's frontage. A tier block's lower row is marked `back`, and the truck does not stop
at it. A block where some
truck class has no such stop is not delivered to, on the hill or in its flat twin. Of Millbrook's
153 blocks 149 are delivered to. The four left out are the plaza and three blocks just below
Fourth Terrace on the north-west flank (0,0, 0,1000 and 0,5), where some truck class has no stop
on the short faces their lots front. A site other than the kerb (a dock, garage, stand or rental lot)
stands on a **plateau**: its block's junctions and the far ends of the streets leaving them share
one height.

### Editing a hill town

A hill town's files are edited by hand, as every city's are. Each was first drawn from a spec by a tool of
its own. Commit fd0ed747 is the last that has those tools.

1. **The checks.** `make run TEST=hilltowns [ARGS="<city id>"]` checks the files of every hill town in about
   20 seconds, and `make check` runs it. The comment at the top of `test/hilltowns.ts` lists what it checks.
2. **The land.** The height field is packed numbers, and no tool bakes it again. A building, house or tree
   can move on the land as it is. Moving a street, or changing a junction's height, also needs new field samples round it.
3. **A house on a slope** needs a foundation that fits its ground (`hillSpan` in `src/city.ts`), and the test gives
   the height it needs.
4. **The finishing tools** run after an edit, each with `ARGS="<city id>"`. `make clearstops DOORS=1` and `make clearstops`
   run in turn until neither changes anything, and `make tractorturns` and `make housepaths` follow.
   Ravensgate's junction controls come from `make vicjunctions ARGS=victorian-ravensgate`.

### Tests

`test/hills.ts` checks Millbrook against its flat twin, the same city file without heights.
`test/hilltowns.ts` checks the files of every hill town, and `test/chunkcost.ts` the cost of
their chunks. `test/cablehills.ts` checks Twin Peaks Bay's and
Seacliff's cable lines, their rails and the cars that run on them.
The comment at the top of `test/hills.ts` lists its checks: the heights, grades and plateaus, the stops and their footprints,
the ground lookup's cost, the streets and junctions, street life, lots and doors, the height
field, the park recipe and the ring, the trucks at every kind of stop, and the camera's view. With `ARGS="sweep <seed>
[truck]"` it plays one whole Millbrook visit of that journey seed instead, with the trucks checked
against the ground on every frame and the traffic on every tenth. `test/chunkcost.ts` holds every
city, flat or hilly, to what a board can draw: no view over its streets may hold more triangles or draw
calls than a frame's limits in `tools/framelimits.ts`. Storybrook's blocks are counted folded, as they lie
until the truck is near. It also limits the ground lookups a hill town's chunks make as
they are built (`HILL_LOOKUPS`, `FIELD_LOOKUPS`).

`make same ARGS="--write <file>"` hashes what every city's buildings come to, and `make same ARGS=<file>`
compares another commit with that file (`tools/rows/same.ts`), to show that a change leaves the cities as they were. With `--chunks` it
compares whole chunks and what stands at the stops, and with `--journeys` 20 minutes of three journeys. It is a tool, because its baseline is a local file
that `make check` could not rely on.

## How the scene carries the cities

The scene carries every city's layout and contents and every road's map packed in one binary
asset, the **world asset**, and unpacks a city's only while it has the city planned and a road's
only while it has a drive along it. Every other city is a small **head**: its city file without
its nodes, streets, blocks and height field (`CityHead` in `src/cityfile.ts`), which is all the visit planner
and the country roads read of it. Every other road is its entry in `src/world-roads.ts` and its
head, its length and its heading at gate b (`RoadHead` in `src/roadmap.ts`), which is all a
city's time and the planner read of it.

The world asset keeps the packed data out of the scene's source. tickr saves at most 8 MB of a
scene's source, and with the data in the source it was 20.8 MB before the street buildings were
added. The street buildings' designs have an asset of their own, `designs_<hash>`, which
`docs/building-tables.md` describes.

The scene never imports the city files, the contents files or the road maps. Before every build of
the scene, a test or a tool, the Makefile runs `tools/pack.ts`, which reads every city's folder and
every road map in `src_world/` and writes two files into `build/world/`, both build output and not
committed. It writes them only when something they pack has changed.

1. `build/world/world-packed.ts` holds the world asset's name and where each packed item lies in
   it (`WORLD_INDEX`). The scene's modules import it from there.
2. `build/world/<name>` is the world asset: the cities' heads and the roads' heads, then each
   city's layout and contents, each road's map and the 2D art (described in "The 2D art"), as JSON
   compressed by `src/pack.ts`, one after another, 55.3 MB packed to 15.3 MB. Its name is
   `world_` and a hash of its bytes, so a new world asset is added beside an old one and never
   replaces one that a published version reads.

The Makefile copies the world asset in among each build's assets and lists it in the build's
`scene.json` (`scripts/scenejson.ts`). `main.ts` hands its bytes to `src/worlddata.ts` when the
scene starts, and so does each tool scene in `tools/` that the toolkit renders. A test or a tool
run as a Node program has no assets, and reads the file the packer wrote.

1. `worldHeads` in `src/worlddata.ts` unpacks the heads on their first use, which is after `main.ts`
   has handed over the asset: the catalogue (`catalogue()` in `src/world.ts`) and `roadHead` in
   `src/roadmap.ts` read them there, and no module reads them as it loads.
2. `fileOf` in `src/cityplan.ts` unpacks a city's layout when its plan builds the city's graph, and
   the plan unpacks its contents at the same time. The journey keeps the plans of the last three
   cities, so the current city, the next and one before it are unpacked at most.
3. `roadMapOf` in `src/roadmap.ts` unpacks a road's map when the journey sets up a drive along it,
   and the drive (`CountryRoad` in `src/country.ts`) holds it as long as it lives.
4. Nothing keeps an unpacked layout or map on its head, since a long day would then come to hold
   every city's and every road's.

To put a build in the editor or publish it, upload its world asset first (`asset_add` under its
name), then the source. Adding an asset changes the scene's draft only: the published version keeps
the assets it was published with. An old world asset can be deleted from the draft once its source
no longer names it.

Measured by a 60 s render of the default build (2026-11-25), the scene holds 36.3 MB of heap after
the start, peaks at 598 MB resident and starts in 2.6 s. With everything packed into the source it
held 136.0 MB and peaked at 833 MB; before the layouts and road maps were packed, with only the
contents packed, it held 334.8 MB and peaked at 1716 MB.

## The 2D art

The scene's fixed 2D paintings are in the world asset as recordings of the calls that paint them,
so their code stays out of the scene's source. They are the roadside attractions' signs, the
billboard ads, the facade atlas with its murals and the logos' outlines, and their paintings are in
`src_world/art/`. A painting may use linear and radial gradients; it may not use patterns, conic
gradients or anything that reads pixels back, since a recording cannot return their results.

`tools/pack.ts` runs each painting against a stand-in canvas (`artRecorder` in `tools/artrec.ts`),
which records every call and property set as an op, and packs each kind of art's ops as one item
under `art` in `WORLD_INDEX`. In the scene, `playArt` in `src/artplay.ts` makes the same calls on a
real canvas, so a painting played back comes out the same, pixel for pixel, as the painting run on
that canvas. The logos are packed as their outlines alone, since `src/logos.ts` paints them at
every size the signs and liveries ask for.

A **live part** is a piece of a painting drawn as it plays back, in place of being recorded.
Lettering shrunk to fit a width must be one, because the fit is measured on the canvas's own fonts,
and a board's fonts may measure differently from those of the machine that packed the asset. The
signs' lettering (`fitText`, built into the player) and the ads' lettering and logos (`atlasText`,
`ryderLogo` and `batonMark`, which `src/signs.ts` gives the player) are the live parts. A painting
that measures text itself fails to record.

A painting runs in plain Node, as `tools/pack.ts` does, so it uses only TypeScript that Node can
strip, and it imports from `src/` only modules that are the same (`src/rng.ts` and
`src/facadetiles.ts`).

## What varies between visits

A city's layout and contents are the same on every visit, in every season. What changes is
chosen by the visit's seeds ("Visits" lists them): the traffic, parked cars, other vehicles,
vignettes, crowd and boats, and the jobs. Season and weather vary as the visit sets them, and the
time of day follows the board's clock unless the visit's spec pins it.

## The world graph

The world graph is a fixed, connected graph whose nodes are the catalogue's cities and whose edges
are country roads. `src/world-roads.ts` lists each road with its id, the city and gate at either
end and its hash key, and it gives each city's place on the world map. Each
road's map is its own file, `src_world/roads/road-<id>.ts` ("Road maps"). It changes only
when cities are added or removed. Every road is driven both ways.

The graph keeps these properties, which `test/world.ts` checks.

1. Every road joins two cities of different styles.
2. Each end of a road uses its own gate of that city, and a gate serves exactly one road. The two
   gates face different ways.
3. A freeway city's way in, gate `g0` where the freeway runs out of town, is the `b` end of its
   road, whose map is drafted to arrive beside the freeway.
4. Every city has at least four roads (five as drafted), to cities of at least three styles.
5. Any city can reach any other in four drives or fewer.

A road's length is its map's, between about 1,100 and 5,400 m as drafted. How long a drive takes
follows from the length, the truck's speed and its stops on the way, and the next city starts when
the truck arrives. A city's time is planned at an average 18 m/s (`DRIVE_PACE` in
`src/journey.ts`). When a city gains a road, it gains a gate by hand edit.

## Road maps

A **road map** holds one country road as a physical road between two gates, and a drive either
way reads the same map. It holds the road's shape, heights and land, its set pieces, and every
item that stands beside it. It is a TypeScript data module in `src_world/roads/`, one per world road,
named `road-<id>.ts` and exporting `ROAD_<ID>`. The 89 maps take 6.8 MB, and the scene carries
them packed ("How the scene carries the cities").

The map uses the road's own coordinates. The distance `s` runs from the end of gate a's street (0)
to the end of gate b's street (the road's `length`, in metres), and the offset `n` is to the right
looking from a to b. The map holds these fields.

1. Its `length`, which is the drive's length.
2. Its centre line as a heading every 2 m, and its height and side-hill amount every 2 m. The
   samples run from 40 m before gate a to 40 m past gate b, or past the end of the freeway stretch
   on a freeway city's way in. The scene rounds each change of grade in the heights into a curve
   (`VERTICAL_CURVE` in `src/country.ts`), so a crest stands lower than its map says and a dip
   higher.
3. Its land every 10 m: how much of it is b's (the rest is a's), how much of the whimsy's
   creeps in, how much of a Victorian city's has (`period`), and how much of it is coast. The
   period rises from 900 m short of a Victorian city's gate to 150 m short of it, and the trucks
   turn into carriages where it passes a half (`CARRIAGE_BAND` in `src/carriage.ts`). How far the
   sketch town has reached is not in the map: the scene works it out from the distance to its
   arrival straight (`RoadGeo.sketchAt` in `src/country.ts`). How far the pop-up town has reached
   is worked out the same way, over the same stretch (`RoadGeo.popupAt`).
4. Its set pieces, each as `RoadPiece` in `src/country.ts` has it, plus the way it faces.
5. Its items: trees, rocks, ponds, wind turbines, pylons, farms, grazing cows, utility poles and
   fence bays, each with its place and what it is.

A drive from b to a maps its distance `s` to `length - s` and its offset `n` to `-n`. The road's
drawing (`src/countryworld.ts`) always works in the map's coordinates, so both drives draw the
same road. What moves (the truck, the camera, oncoming cars, the herd, the tractor, the boat)
works in the drive's coordinates, through `CountryRoad` in `src/country.ts`. The arrival straight
that a seek into a city needs is the last stretch of the same map.

A set piece's `way` says whose coordinates its fields use and which drivers it faces: 1 for a
driver from a to b, -1 for one from b to a.

1. Signs that only make sense one way come in pairs, one for each way: the leaving, distance and
   welcome signs.
2. A weigh station serves only its own way, so it is open only on a drive that way, and a tractor
   pulls out of its fields only ahead of a driver its way.
3. A truck stop, an attraction, a fruit stand and a gas station keep their one sign, facing the
   way the map was drafted. A driver the other way sees its back.
4. A ferry's two terminals are alike, so it serves both ways. A rail crossing, a cattle crossing
   and a work zone stop or slow the truck from either side, and their warning signs and a row of
   billboards stand at both ends of the piece, facing each way.

Every road has one roadside attraction, and no two roads share one. The attraction piece's
`variant` picks it from the list in `src/attractions.ts`, which runs in road order, so road rN's
attraction is entry N. `test/roads.ts` checks that each road has exactly one attraction and that
it is the road's own entry. Each attraction's sign is a painting of its own, the entry of the
same number in `src_world/art/attsigns.ts`, and the test checks that the two lists are the same length.

A road's coast is on one side for its whole length. It is on the right looking from a to b when a
is on the sea and the road meets it at a's way in (`g0`), where a's shore bends in to meet it,
unless b's does the same; otherwise it is on the left.

The land's noise, its colour bands and fields, the ferry water's wave streaks and the broken ends
of utility wires stay hashed from the map's key, because they are the land's surface. Weather,
season, oncoming cars, the herd crossing, the tractor's run, the train, the turbines' speeds and
whether a weigh station is open belong to the drive and hash the visit's drive seed.

## Visits

A visit holds every parameter that sets up one city of a journey (`Visit` in `src/visits.ts`).

1. Its **city** is a catalogue city.
2. Its **arrival** is the road the truck arrives by and the way it drives it, which fixes the gate
   it enters at.
3. Its **jobs seed** chooses the stops, cargo and loads.
4. Its **dressing seed** chooses the traffic, parked cars, other vehicles, vignettes, crowd and
   boats. It hashes the city's key, the visit's number and the journey seed, so two visits to one
   city differ.
5. Its **gag seed** chooses the street vignettes. The clowns come when a jam holds the truck, and
   humorous cargo comes with the jobs at the rate `humorFrequency` sets.
6. Its **drive seed** chooses the events on the country drive out, such as a train at a crossing
   and the weather along the road.

The scene picks the journey seed at random when it starts, unless the `seed` setting fixes it. The
planner derives every visit from the journey seed and the visit's number alone, so scrubbing
replays the same visits.

Any visit can be set up exactly by a **visit spec** (`VisitSpec` in `src/visits.ts`), and one that
gives everything plays the same under any journey seed and at any place in a journey. A test builds
the visit its scenario needs through `Journey`'s `visits` argument, and a test render does the same
through its run spec's `visit=` or `scenario=` (`tools/run/spec.ts`), so neither searches seeds for one that happens to
produce it. A test of variety still runs the planner over many journey seeds, and turns what it
finds into a spec by capturing it.

A spec may give each of these, and the journey draws whatever it leaves out:

1. The city, the road it arrives by, and the truck it starts in.
2. The season, the weather, and whether snow lies on the ground.
3. The **freight** it arrives with, or `"none"`. The visit before it picks this up last.
4. The hour of day it arrives at. The board's clock sets the hour otherwise.
5. Its seeds: jobs, dressing, gags and drive.
6. Its **stops**, as batches. The journey plans stops a batch at a time whenever its queue runs
   dry (`planStops` in `src/journey.ts`), and a spec's batches are taken in turn before any are
   drawn. Each stop names its site by name, or by block as `"bx,bz"` where a name is shared, and
   the journey checks it against the city: a pickup's site must be one its cargo comes from.
7. Its **index** and **clock**, which make the spec independent of where it is played. The job
   draws are keyed by the jobs seed and the index, which is the visit's own number unless given.
   The lights, the street life and the crew's idle motion run on the visit's clock, which starts
   from the journey time the visit began unless given. Both defaults reproduce a seeded journey
   exactly.

`Journey.captureSpecs` writes out the spec of the visit being played, with the stops drawn so far,
together with the next visit's city, road and freight, which set this visit's way out and last
pickup. `test/visitspec.ts` plays a seeded visit with its street life and crew, captures it, plays
the capture as the first visit of a journey with another seed, and requires every step to match.

**Scenarios** (`src/scenarios.ts`) name a spec and the stop to watch. `test/scenarios.ts` plays
each under two journey seeds to that stop, requires the two to agree with each other and with the
stops written, and checks a team lift's load through the doorway. It also lists a city's sites for
writing one (`ARGS="--sites <city id>"`). `Journey.stopTime` finds when a stop's dwell begins,
which a test render uses to start just before it (a run spec's `stop=`, or a scenario's `start.stop`).

## The visit planner

The visit planner picks each next city from the current city's roads, as a pure function of the
journey seed and the visit's number. It treats every catalogue city alike, whatever its style. The
first city is any city, entered by one of its roads. From each city the planner takes a road other
than the one it came in by, to a city of another style, and among those it prefers, in turn:

1. a city not among the last `RECENT` (8) visited, if there is one;
2. the city whose onward roads lead to the most cities not visited lately, looking four visits
   on, then the one visited fewest times so far, then the one visited longest ago.

`test/world.ts` runs the planner over many long journeys and fails if a visit breaks these rules:
two cities in a row share a style, a city comes back within `RECENT` visits, the truck drives back
along the road it came in by, a city's visits stray more than 25% from its style's mean, or two
visits to one city share their dressing. It prints the frequencies it saw.

## Authoring

A city, the world graph and a road map are each drafted once by a tool and owned by hand from then
on: no tool redraws a file that exists. Later tools only fill in their own fields, such as a
city's tractor turns or its contents' doors. Replacing a city means drafting a new one.

1. `make draft ARGS="<style> [candidates]"` runs `tools/draftcities.ts`. It
   generates candidate cities of one style with the old generator (`tools/generatedplan.ts`,
   `tools/citygen.ts`, `tools/outlinegen.ts`, `tools/freewaygen.ts`), keeps those
   `cityProblems` in `tools/cityfiles.ts` finds fit for play, and writes the five that differ most
   as new city folders, each with its city file and contents file. It names them from the style's
   list of names in its style file. Once they are in `src/world.ts`, `make tractorturns` (step 4)
   writes their tractor bans.
2. `make draftworld` runs `tools/draftworld.ts`, which drafts the world graph's
   roads and assigns gates to them.
3. `make draftroads` runs `tools/draftroads.ts`, which drafts a map for every road
   that has none from the generator's rules (`tools/roadgen.ts`).
4. `make tractorturns [ARGS="<city id> ..."]` runs `tools/tractorturns.ts`, which
   writes each city's `noTractor` lists afresh and changes nothing else in its file. Run it after a
   hand edit that moves a junction, a signal pole, a stop sign or a piece of street furniture.
5. `make clearstops ARGS="<city id>" DOORS=1` redrafts the facilities' doors from their buildings, and
   `make clearstops ARGS="<city id>"` clears the pavement at the stops and doors (`tools/clearstops.ts`).
   Run them in turn after a change to a city's buildings until neither changes anything, and then step 4.
6. `make restyle ARGS="<city id> <style> <name>"` runs `tools/restyle.ts`, which drafts a city of
   another style on a catalogue city's street plan. The new city keeps the old one's nodes,
   streets, gates, blocks, districts, parks and plaza, so it fits the old one's roads, and its
   facilities, doors and contents are drawn afresh by the new style's rules. Then put its id in the
   old one's place in `src/world.ts` and `src/world-roads.ts`, draft those roads' maps again
   (step 3), redraft the doors and furniture as step 5 says, and run step 4.
7. `make housepaths [ARGS="<city id> ..."]` runs `tools/housepaths.ts`, which writes the paths from
   the houses' doors to the pavement into each city's contents file, as its header describes. Run it
   last, after a city is drafted or its buildings change, again and again until it
   changes nothing. It lists each hill house that no new path reaches, and leaves it the path it had.

## The whimsy city's trades

The whimsy towns have their own trades and the knitting works, and no facility of any other
city's. The trades are the facilities in `src/facilities.ts` whose ids start with `wh` (each marked
`whimsy`). A whimsy city draws them by district, and every other city draws only the rest
(`facilityAt`). Every trade is a kerb stop, so the works' dock is a whimsy town's only site.

The four towns were given their trades in one pass when the trades were made. Each block but the
works took the trade a whimsy city with no file would draw for it, by its district and its key.
The blocks that had held a modern dock, stand, garage or rental lot were lotted
afresh, their doors redrafted and their stops cleared as step 5 of "Authoring"
says. A town's plaza stays on the block its contents put it on (`CityPlan.plaza`), so a change of
facilities never moves it.

`test/tractorturns.ts` checks that a city of each style lists the moves the sweep bans, that a
tractor can still get in and out by every gate, and that a tractor driven through two towns keeps
to its moves and clear of every pole.

`test/catalogue.ts` checks that every catalogue city loads, is fit for normal play (its streets let
the truck and traffic get from every node to every other, and every site's kerb is drivable),
reads back as written with its contents, and has an id matching its style and name.
`test/contents.ts` checks that a city drawn from its listed recipes is the city the rules draw,
chunk by chunk and triangle for triangle (to 2 cm). Only the drafting tools still use the rules, so it
checks one flat city, Midtown, unless others are named. The rules never drew a hill town's contents. `test/roads.ts`
checks every road map, and `test/world.ts` the world graph and the planner.

## The sketch city's trades

Inkwell, the sketch town, has its own trades and the printing works, and no facility of any other
city's, in the way the whimsy towns have theirs. The trades are the facilities in
`src/facilities.ts` whose ids start with `sk` (each marked `ink`): the pencil, ink and paper
makers, the stationer, the bindery and the other trades of drawing and printing, with a bakery, a
grocer and the town's own houses, flats and Ryder depot. Every trade is a kerb stop, so the
works' dock is the town's only site. Its goods are `INK_CARGO` in `src/cargo.ts`, and
`test/themecargo.ts` checks that only those move there.

Inkwell was drafted from scratch onto Tumbledown Tuft's five roads (r12, r35, r51, r69 and r83),
whose maps were then drafted again; it is the a end of every one of them. Its look is described in
the README, under "Source".

Its houses, shops, works and offices come from its history (`docs/histories/inkwell.md`, and "Streets with a history").
Three things set it apart from the other towns that follow one.

1. **The seams.** Shaft Avenue, Diagonal Street and Shepherd Avenue each cross the whole town, side by side from the
   north-west to the south-east. Fronts on them stand 2.2 m back behind a strip of paving, except in the Block Yard
   (`seam` in `tools/inktown.ts`).
2. **The Block Yard.** Its quarter lies along Diagonal Street in the north-west, and its walls are filled with ink and
   drawn on in paper. After dark they turn pale.
3. **Line for colour.** Every type is drawn in paper and ink by `src_world/designs/ink/pen.ts`, `src_world/designs/ink/yard.ts`, `src_world/designs/ink/comic.ts`,
   `src_world/designs/ink/clear.ts` and `src_world/designs/ink/guide.ts`, with what they share in `src_world/designs/ink/ink.ts`. `make view VIEW=inkstreet` renders rows of them (`tools/view/sketch.ts`).

The town has 601 junctions, 1,051 streets and 451 blocks.

## The pop-up city's trades

Storybrook, the pop-up town, has its own trades and the box works, and no facility of any other
city's, in the way the whimsy towns and Inkwell have theirs. The trades are the facilities in
`src/facilities.ts` whose ids start with `pp` (each marked `pop`). Most make things that fold or
are made of paper and card, such as the lantern maker, the map folder, the folding-chair works and
the toy-theatre maker. The rest are the town's everyday shops, its houses, flats and Ryder depot,
and three parks. Every trade is a kerb stop, so the works' dock is the town's only site.

Its goods are `POP_TOWN` in `src/cargo.ts`, and every job there draws from them alone. The works
sends its flat-packed boxes on as freight to the next city, and the city before Storybrook brings
in reels of board, bales of tissue paper or bolts of canvas (`POP_FREIGHT_IN`, `freightFor` in
`src/journey.ts`). `test/themecargo.ts` checks that only those goods, and another themed city's exports,
move there.

Storybrook was drafted with `tools/draftcities.ts` onto Wumbleton's five roads (r10, r31, r52, r66
and r85), whose maps were then drafted again; it is the a end of every one of them. Its streets
are a square grid only, since a block folds along its middle lines (`STYLE_POPUP` in
`src/city-popup/popup-style.ts`). Its look is described in the README, under "Source".

## The fair town's trades

Futura, the fair town, has its own trades and the fairground, and no facility of any other city's,
in the way Storybrook and Inkwell have theirs. The trades are the facilities in `src/facilities.ts`
whose ids start with `fr` (each marked `fair`). They are the world of tomorrow as a World's Fair
of about 1964 showed it: the robot works, the atomic kitchen works, the plastics plant, the colour
television company and the model rocket works, and the monorail yard, which takes their parts.
The rest are the town's everyday shops in their space-age dress, such as the automat, the saucer
diner and the picturephone office, with its houses, apartments, Ryder depot and three parks. Its
four big works have docks; every other trade is a kerb stop.

Its goods are `FAIR_TOWN` in `src/cargo.ts`, and every job there draws from them alone. The
fairground sends crates of fair souvenirs on as freight to the next city, and the city before
Futura brings in drums of plastic pellets, sheets of aluminium or crates of vacuum tubes
(`FAIR_FREIGHT_IN`, `freightFor` in `src/journey.ts`). `test/themecargo.ts` checks that only those
goods, and another themed city's exports, move there.

Futura was drafted with `tools/restyle.ts` on Higgle-on-the-Wobble's street plan, so it keeps
that town's five roads (r19, r27, r49, r64 and r87), whose maps were then drafted again, and its
streets were given names of the period by hand. Its Circle of Nations was widened to 90 m by hand, for the pavilions
that stand round it (`docs/histories/futura.md`).

## Kneadham, the clay town

Kneadham (`putty-kneadham`) is a town made of modelling clay. Its history is in `docs/histories/kneadham.md`. It took Foundry
Falls' place in the catalogue, with that town's five roads (r8, r25, r45, r57 and r77). Its street plan is its own, and it has no
sea and no freeway. It has 267 blocks, of which 34 are water.

1. **The models.** Nearly everything that stands or drives in the town is a finished clay model, sculpted on the Mac by the tool in
   `src_clay/tool/` from the files in `src_clay/models/`. `tools/claypack.ts` packs them into
   an asset of their own, `clay_<hash>`, which is uploaded with the scene as the world asset is.
2. **Three levels.** Each model has a near and a far version, and a building, a tree and a street lamp have a distant one too.
   `clayMeshes` in `src/clay.ts` merges a tile's models, and `CLAY_FAR` there says how far off each level begins. A tile far off
   is a single draw.
3. **The finish.** `applyClay` in `src/clay.ts` adds the marks of hands and tools, streaks in the pigment, a soft oily sheen and the
   sun's shadows to the scene's own materials. The marks also shade the light that comes from all round, so they show in shade and
   under the lamps. The strengths are the constants above `applyClay`; `CLAY_PRINTS` is how many of the thumb presses in a repeat of
   the pattern show a print. The trucks' and the crew's materials have the finish only while Kneadham's land is near, so no other
   town pays for it.
4. **The street plan.** `puttyPlan` in `tools/puttytown.ts` draws it. Every block grows round a seed and reaches as far as is nearer
   to that seed than to any other, and each quarter sets its seeds in a pattern of its own. `make kneadplan` writes the city file and an empty
   contents file from the plan, over any edit made by hand, and places the street furniture by the shared rules (`src/decor.ts`). `make kneadtown` then fills the lots from the history (`tools/kneadtown.ts`). The doors,
   the pavements at the stops, the tractor's turns and the paths follow as in "Authoring".
5. **The trades and goods.** Every trade is a kerb stop, and its id in `src/facilities.ts` starts with `kd`. Every job draws from
   `PUTTY_TOWN` in `src/cargo.ts`. Teapots and doorsteps go on as freight to the next city (`PUTTY_FREIGHT`), and the city before
   brings in what `PUTTY_FREIGHT_IN` lists. All of the goods fit a box truck, so the reefer's lift gate never works there.
6. **The trucks.** On the way into town the Ryder truck turns to clay that was pressed into shape with a thumb: a mustard cab like an
   egg, and a cream box with dents and a red band (`src/city-putty/putty-truck.ts`, and `clayBody` in `src/truck.ts`). Every size of truck has
   one (`truck-thumb.ts` among the models). Its cargo box, doors, ramp and lift gate stay the size they were, so the crew work as they
   do anywhere. The change takes about 0.7 s of driving (`CLAY_KNEAD` in `src/truck.ts`): the truck is slammed flat, with its driver, and springs
   back up. Its exhaust is lumps of grey clay (`PUFF_CLAY` there, and `src/puffs.ts`). The town's other Ryder trucks, and those parked at a truck stop on its land, are clay too. A lorry made of rolled
   modelling-clay bars (`kdBars`) drives in the town's own traffic.
7. **The lanes** stand 2.7 m apart, where other towns have 3 m (`laneGap` in `putty-style.ts`), so that the truck's fat wheels keep
   off the kerb.
8. **The River Slip and its canals.** `putty-build.ts` draws ribbons of colour on the water, and its barges and pinched boats.
9. **The shadows.** `src/clayshade.ts` draws the town's distant models into a shadow map, and draws it again only when the view has
   gone 9 m, the sun has moved, the sun has come out or a tile has come. Shadows drawn every frame took the night drive from 28.6 to
   38.4 ms a frame (the median) on test board 03 on 2026-12-29. Vehicles move, so the map leaves them out, and the
   quad on the ground that darkens each one's foot holds its shadow too. Buildings, trees and street furniture have such a quad for
   their feet, and people have none.

The town was timed on the same board on 2026-12-30 in this finish and in the one before it, which had fainter marks and no shadows.
Each finish ran once on each run, and the figures are from 5 s into it. The 90th percentile is that of the slowest second:

| Run | Mean before | Mean | 90th percentile, at worst | Most triangles | Most draws | Frames over 33 ms |
|---|---|---|---|---|---|---|
| Delivery in Slabside, day | 17.4 ms | 19.0 ms | 29.3 ms | 291,762 | 125 | 3 of 669 |
| Delivery in Pinchbeck, day | 18.2 ms | 19.0 ms | 27.1 ms | 344,941 | 147 | 4 of 644 |
| Delivery in Coilham, night | 20.1 ms | 21.3 ms | 29.8 ms | 279,894 | 128 | 3 of 1,039 |
| Drive in, evening | 21.1 ms | 22.6 ms | 51.4 ms | 263,793 | 153 | 65 of 1,888 |
| The road where the town's programs compile | 16.0 ms | 16.5 ms | 377.9 ms | 143,193 | 90 | 28 of 1,837 |

The road's stalls are the town's programs compiling on open road, before the town comes into view. The longest is 378 ms, where the
finish before had 294 ms.

Street furniture cost nothing measurable. It was timed on the same board on 2026-12-30, with the traffic lights and stop signs
drawn and in the finish before this one, against the same town without furniture. Each version ran twice, and the figures are each run's mean frame from 5 s on:

| Run | Without furniture | With furniture |
|---|---|---|
| Delivery in Slabside, day | 17.1 and 16.9 ms | 16.6 and 16.9 ms |
| Delivery in Pinchbeck, day | 17.4 and 16.8 ms | 17.9 and 17.4 ms |
| Delivery in Coilham, night | 19.8 and 19.1 ms | 19.1 and 19.9 ms |
| Drive in, evening | 21.8 and 21.6 ms | 21.9 and 21.3 ms |

The most triangles in a frame rose from 271,302 to 280,376, in Coilham.

## Overpost, the flown town

Overpost (`scifi-overpost`) is the one flown town: its trucks turn into spaceships at its edge and fly between towers that
stand on decks. Its history is in `docs/histories/overpost.md`. It took Bayview's place in the catalogue, with that town's
five roads (r18, r28, r41, r52 and r71) and its street plan, and it has no sea and no freeway. It has 521 blocks.

A **flown town** is one whose city file has `flown` (`FlownTown` in `src/flight.ts`). Every other town is driven as it
would be without that module.

### How a flown town is laid out

The town is raised over its land, and the land stays where it is. The roads, the countryside and the next town therefore
keep the heights they have everywhere else.

1. **The lanes** are the streets of the city file, 42 m over the land (`flown.lanes`). The traffic keeps to that height,
   which is the town's level 0. A lane's middle is 4.6 m from the next one's (`FLOWN_LANES`), where other towns have 3 m,
   so that a ship with its wings out clears a bus beside it.
2. **The decks** are one to a block (`flown.levels`), at -14, 0, 14 or 28 m over the lanes. The shares are a fifth, 35%,
   30% and 15% of the blocks, lowest first. The layout tool swaps them about until few neighbours are level with each
   other. A deck begins 9.2 m from the middle of its street (`DECK_FROM`) and has its corners cut off by 3 m, for a ship to
   turn past. People stay on their own block, since nothing crosses the gap on foot.
3. **Under a deck** are gutted freighters, laid crosswise on one another, down to the old streets on the land, whose lamps
   are lit. There are 2, 4, 5 or 6 of them, for the lowest deck to the highest. `src_world/designs/scifi/deck.ts` draws a
   block's deck and its hulls as one recipe, `scifiDeck`.
4. **A block's ground** is a 33.2 m square behind a walkway 4.2 m deep. It holds one great tower, two slabs back to back
   or up to four small buildings round a court.
5. **People tubes** (`flown.tubes`, `src/city-scifi/tubes.ts`) come out of one building, run over a walkway for two or
   three blocks and go into another. They rise and fall as the decks do. Over a street a tube is in one of the gaps
   between the heights that ships fly level at (`OT_GAPS` in `tools/overposttubes.ts`). Thin freight pipes run under some.
6. **Bridges** are short tubes straight over a street, under the same rules. A bridge for walking on is not built.
7. **Rings of lamps** float over the junctions in place of signals (`scifiRing`).
8. **What hangs over a street** is listed as boxes in `flown.hanging`, which are worked out from the tubes (`tubeHanging`).
   The planner keeps climbing ships clear of them.

`make overposttown` lays the town out again (`tools/overposttown.ts`). It keeps the junctions, streets, gates and blocks'
districts and its tubes, and writes everything else in the city file and the contents file afresh, over any edit made by
hand. `ARGS=tubes` lays the tubes anew as well, which moves many of them. The script holds
the numbers: the share of each level, the odds of each size of lot, the heights of each district and the designs that each
lot admits (`OP_TYPES`). A block whose trade has a design of its own gets a lot of the right size, and the design stands
on the first lot. Run it after a change to its rules or to the list of designs. It also works out which sides of the
blocks a ship can deliver to by ramp, by tube and by crane, given what hangs over the streets, and lists them in the city
file.

### Flying it

A truck on its way from one stop to the next climbs or dives from the one's level to the other's, at a grade of 35% at
most (`flown.grade`).

1. **The climb** is planned with the route (`planClimb` in `src/flight.ts`) and stored in it, so the height is a function
   of the distance along the way (`Path.yAt`). It keeps clear of whatever hangs over the streets, and it meets the
   traffic's height only on a stretch clear of every junction.
2. **A longer way** is taken where the shortest has no room for the climb (`throughEnds`). A leg of over 400 m
   (`SWOOP_OVER`) also goes to another level and back, where that fits.
3. **The stops** of a visit are spread over the levels: each is chosen among the blocks at the level visited least so far
   (`levelsLeast` in `src/journey.ts`).
4. **A delivery has the right of way.** The lights ahead turn green for the ship, and the traffic gives way where it comes
   down among it.
5. **The road in** climbs 42 m between 460 and 80 m short of the gate (`roadClimb`). The truck changes into its ship
   over the 60 m before that and folds its wheels as it rises, and the way out does the same in reverse (`flyShip` in
   `src/ship.ts`). A ring of light sweeps from the nose to the tail in both changes. The truck and the ship stand in one
   place, and the ring's plane cuts each where the other begins (`applyWipe` in `src/cutaway.ts`).
6. **The hull acts.** It leans its nose a little into a climb or a dive, banks, and rocks as it hovers. `ANTICS` in
   `src/flight.ts` holds how much. Only the drawn hull moves this way, and its place, its doors and the crew's ground do
   not.
7. **The camera** cuts only when something happens: a long climb or dive, an ambush, or a stop. In between it is one
   follow behind the ship, which glides aside for tubes, decks and towers (`dodgeStep` in `src/director.ts`). A kerb
   stop has one camera for its whole length (`townPlan`), apart from the cargo's close-up. It opens on the name over the
   door as the ship comes in, holds through the work and watches the ship leave. At a tube or crane stop it pans with
   the crew, and it cuts to the nose and back when a barge comes there. The cargo's close-up plays here as in every city
   (`planClose` in `src/director.ts`). It is on one trip of a stop at most, and some stops have none.

### Its theme

1. **The style** is `src/city-scifi/scifi-style.ts`, and `scifi-theme.ts` does its work each frame.
2. **The buildings** are types in `src_world/designs/scifi/`: the freight exchange in `office.ts`, homes in `homes.ts`,
   works in `works.ts`, the dock in `scifi-dock.ts`, what is public in `public.ts` and shops and offices in `shops.ts`.
   `examples.ts` has three more. They share one kit, `scifi.ts` in that folder and `src/kit/scifi.ts`, and the guide for
   designers is at the top of the first. `make scifisheet TYPES=<types>` renders them one at a time.
3. **The walls** are one material (`scifi-walls.ts`), which paints hull plate, windows, neon and shop signs from
   numbered patterns (`scifi-tiles.ts`). Every colour comes from one palette, `PO_LOOK` in `scifi-palette.ts`. Parts
   that move, such as a radar's dish or a condenser's vapour, are moved by a shader (`moving.ts`).
4. **The air** (`scifi-air.ts`) is the light of each hour and the chartreuse smog that fills the streets from below. Both come
   and go with the road into town. `scifi-skyline.ts` draws the towers in the distance.
5. **The people** (`folk.ts`) are dispatchers, couriers, shoppers and others known by their outlines. About one in six is one
   of the Sorting Hall's robots, or a visitor from elsewhere.
6. **The scenes beside the route** (`life.ts`) take the place of the vignettes. There are eight: seven last about
   seven to nine seconds and one 11. A leg can have two at corners as well as those along its straights, and a kerb stop
   has one on its walkway where there is room.
7. **A freighter** (`scifi-balloon.ts`) drifts over the town in place of the blimp. It is a saucer that carries one
   enormous container in four clamps, with an advert on each side.
8. **The printed matter**, which is the adverts and the shop and street signs, is painted in
   `src_world/art/scifi-adverts.ts` and played back by `scifi-signs.ts`.

### Its trades and goods

Overpost has its own trades and the Grand Sorting Hall, and no facility of any other city's, in the way Futura has
its own. The trades are the facilities in `src/facilities.ts` whose ids start with `po` (each marked `scifi`). They
serve a city that lives in the air by freight, such as the tube fitters, the noodle main, the shop that sells gravity
and the workshop for refusal lasers. The rest are its houses, flats, parks and Ryder depot. The town hall, the library and
others that there are only a few of are placed by `OP_FEW` in `tools/overposttown.ts`. Their names are in
`src/city-scifi/scifi-city.ts`, and a trade with a painted sign always goes by the sign's name. Every trade
has its name on a board over its door, at the height in `src/city-scifi/name-boards.ts`. The board is the trade's
painted sign if it has one, and has the name lettered on it if not (`src_world/designs/scifi/boards.ts`). Every trade is
a kerb stop, so the hall's dock is the town's only site.

Its goods are `SCIFI_TOWN` in `src/cargo.ts`, and every job there draws from them alone. `src_world/designs/scifi/goods.ts`
draws them. The hall sends capital letters, and boxes that contain slightly larger boxes, on as freight to the next city.
The city before Overpost brings in squares of real ground, lengths of tube glass or drums of tether cable
(`SCIFI_FREIGHT_IN`, `freightFor` in `src/journey.ts`).

Every city can take every other city's exports, whether or not a road joins the two now. When a road leads from one
themed city to another, the truck carries the first one's exports. The shops, homes and eating places that take them
are `SHOPS`, `HOMES` and `TABLES` in `src/cargo.ts`, and a new themed city adds its own to those lists.
`test/trade.ts` checks every pair.

### Its vehicles

1. **The ships** are what Ryder's trucks become (`src/ship.ts`). Each truck has a shape of its own in
   `src/city-scifi/ship-specs.ts`: the 16 ft box is the Hopper, the 26 ft box the Freighter, the reefer the Cryo ship, the
   flatbed the Sky sled, and the tractor-trailer a tug and its barge. A ship's bed is its truck's, so the crew's work in it
   is the same. Its wings fold at a stop.
2. **The traffic** is hover vehicles alone (`HOVER_KINDS` in `src/vehiclekinds.ts`, `src/city-scifi/hover.ts`): runabouts,
   freight vans, taxis, hoverbikes, buses, barges, noodle bars and a sofa whose owner is asleep.
3. **The background streams** are more of the same, 28 m under the lanes and 44 m over them, with those that run the other
   way 5 m further off (`STREAM_AT`, `STREAM_STEP`). Nothing meets them, so they are only drawn.
4. **The tubes' riders** (`src/city-scifi/riders.ts`) all go one way at one speed, and slow to a stand together now and
   then. `src/city-scifi/tubeview.ts` draws the glass.

### Its deliveries

A stop is made in one of six ways, and `StopBy` in `src/visits.ts` names the two that a visit's spec can ask for.

1. **By the ramp.** The ship hovers level with the deck and lets its tail down on a landing stage that
   slides out from the walkway. The tail keeps its length, so the ship parks with its hinge that far from the stage
   (`shipLayout` in `src/truckspec.ts`, `doorAhead` in `src/flight.ts`).
2. **By the hover jack.** What is too heavy to carry goes at a ramp stop on a floating pallet jack. The driver rides it out
   of the tail, round over the street and in at the door (`src/crewfly.ts`).
3. **By the tube.** The ship hovers 7 m over the deck (`HOVER`) and lets down a straight glass tube, and the driver rides a
   disc in it. The tail swings out level as a plain leaf and then opens into a ring, the disc growing in its middle,
   and the glass slides out of the collar under the ring. It goes back in reverse (`tailAt` in `src/chores.ts`). A box
   truck or the reefer does this at half the kerb stops whose goods fit with 10 cm to spare (`tubeTakes` in
   `src/chores.ts`).
4. **By the airlock.** At the Sorting Hall's dock the ship stops 3 m short of the bay. A collar runs out to its tail, and
   the loads roll across by themselves (`lockChores` in `src/crewfly.ts`). A load that does not roll, or leaves the driver
   no room, has the ship back right up to the platform. The barge does not fit the dock, so no cargo it carries goes to the
   Hall.
5. **By the sky crane.** The flatbed's sled hovers where a ship does for its tube. An arch on its deck carries each load
   out past its tail and lowers it to the walkway on a striped beam, and a worker pushes it in at the door
   (`src/crewcrane.ts`). It goes only to the sides of blocks that have room for it (`cranes` in `src/flight.ts`, which
   `tools/cranestops.ts` decides).
6. **By the barge's robots.** Behind the tractor's barge a string of flying robots carries the pallets between its hold
   and the door, while the driver signs a robot clerk's form at the tug's nose (`src/crewbarge.ts`).

People on the decks step out round the shop fronts that stand over the walkway, and the street scenes keep from in front
of the deepest ones. `make overposttown` measures the fronts (`fronts` in `src/flight.ts`, `tools/shopfronts.ts`).

At a truck swap the driver rides from the one ship to the other on a lifting pad that comes down out of its belly
(`padSwap` in `src/crewbarge.ts`).

### Its ambushes

A billboard with rockets cuts in front of the ship, the ship burns REFUSED on it with the one large laser in its roof,
and it flies through what is left. `src/city-scifi/ambush-plan.ts` plans this, `ambush.ts` draws it, and `ship-laser.ts`
draws the laser.

1. **How often.** The ship has one on nearly every leg with room for it, which makes two or three in most visits. `AMBUSH`
   holds that share, the most in a visit and the least time between two.
2. **Where.** It needs a straight stretch through one junction, whose side street the billboard comes out of. The ship
   has to be well over or under the traffic, and no tube may hang there. Where the ship climbs or dives, the billboard
   keeps to its way (`ambRise`).
3. **On the way in.** Every visit begins with one, a plain shot a few metres inside the gate, so that whoever watches
   knows what the later explosions are (`gateAmbush`). There is no side street there, so the billboard drops from above, and
   the ship may be at the height of the lanes. To leave it room, the ship goes straight on over the first junction
   (`routeTo` in `src/journey.ts`), and the traffic there waits until the ambush is over (`src/life.ts`).
4. **What happens.** An ambush lasts from five seconds to a little over six. About one in three is a variation: a
   billboard says sorry, hides a smaller one behind it, sees the laser and leaves, or is shot by another ship first.
5. **When it is settled.** It is chosen with the route from the visit's seed, and its clock is the ship's distance along
   the way, so scrubbing back shows the same one.

Other vehicles are ambushed too, in the background, and shoot their billboards from a gun that comes up through the roof
(`src/city-scifi/skirmish.ts`). Every `SKIRMISH.every` seconds one begins with a vehicle that the camera sees now and is
likely to see when the shot is fired, if there is one with open air before it. The billboard drops from above it or
rises from below. None begins near the ship or during its own ambush. After a jump in time the vehicles are chosen
afresh, so scrubbing back can show another one.

### Rendering and testing it

```bash
make shot RUN='overpost at=200' SECS=60 VIDEO=1            # a fixed visit, which stops at all four levels
make shot RUN='overpost deliver=tube,drop,14' VIDEO=1      # one delivery (tools/run/spec.ts)
make when RUN='overpost seed=5 ambush=nested' FIND=begins   # when that visit's ambushes begin, undrawn: a time for `at`
make shot RUN='overpost ambush=nested' VIDEO=1             # an ambush of one kind wherever there is room
make view VIEW=scifihover                                  # its traffic (tools/view/scifi.ts); also scifiriders
```

1. `test/flight.ts` plays the fixed visit and checks the flight, the cameras and the drawn hull. `test/flown16.ts` and
   `test/flown26.ts` play random visits in the two box trucks and try the ways between a sample of stops.
   `test/flownall.ts` tries the way between every two stops and through every gate, which takes about 45 minutes for a
   truck.
2. `test/tubefit.ts` checks that nobody and nothing in a delivery passes through the ship, the glass, the deck or the
   building.
3. `test/tuberiders.ts` checks the same of the people tubes, and that the background streams keep apart.
   `test/movercross.ts` checks that no stream or tube runs through a building, and that each tube ends at a wall.
4. `test/scififeet.ts` checks that everybody on foot stands on a deck, and `test/scificargo.ts` that only Overpost's goods
   move there.
5. `make camcheck ARGS="<logs>"` reads renders made with `camlog` and counts the frames whose camera has no town round it.

## Otherwise, the surreal town

Otherwise (`surreal-otherwise`) is a town of five quarters with bare sand between them, joined by streets on each of which
something impossible happens. Its other streets, its trucks and its crew are ordinary, and so are most of its deliveries. Its history is in
`docs/histories/otherwise.md`. It took Grand Central's place in the catalogue, with that town's five roads (r2, r24, r43, r53
and r68). It has 304 blocks, no freeway, no elevated line and no sea.

### How it is laid out

`tools/otherwisetown.ts` (`make otherwisetown`) lays the town out and writes its city file and its contents file. It draws the
same town every time, and it fails when the plan breaks one of the rules here. Its tables at the top hold the quarters, the marvel
streets, the gates and the trades.

1. **The quarters** are square grids of 60 m blocks. Three are quarters of the Rows, with houses and shops: the Near Rows in the
   north-west, the Far Rows in the north-east and the Low Rows in the south-east, each of 72 blocks. The Slackworks, in the
   south-west, have 72 blocks of works. The Returns, in the middle, have 16 blocks of offices of five to nine storeys.
2. **A marvel street** joins two quarters that lie next to each other. It is one-way, and the same two quarters are joined by another
   that goes the other way. Eight of them, those of the Returns, are 240 m long, and the other ten are 360 m. Nothing but plain lies within
   40 m of them. Each of the 17 marvels has one street, except `plain`, which has two.
3. **The plain** is open land in the city file, so it is drawn with the ground of the town's outskirts (`src/city.ts` `openLand`).
4. **The carriers' roads** are ordinary two-way streets with the tag `service`, well away from the marvel streets. A
   tractor-trailer goes between quarters by these alone, and `make tractorturns ARGS=surreal-otherwise` reports whether it can reach
   every stop and gate.
5. **The gates** are one each in the Near Rows' north and west, two in the Far Rows and one in the Low Rows.

A marvel street has no furniture, trees, signals or stops in the files. What stands along it is drawn by its marvel.

Almost every visit crosses the plain. Until it has, the truck goes to its next stop by the plain when that is at most 1,600 m longer, and
out of town by it when that is at most 4,000 m longer (`PLAIN_MORE`, `PLAIN_LAST` and `overPlain` in `src/journey.ts`). A
tractor-trailer never does, since it keeps off the marvel streets.

A visit makes 6.2 stops, drives 7.0 marvel streets and lasts 31 minutes. These are the means of 60 simulated visits, 12 from each
gate, in which every marvel came up at least nine times and the plain was crossed in all 60.

### Its buildings

`tools/otherwiselots.ts` fills every block's lots. Its table, `OTHERWISE_TYPES`, gives each building type its quarter, its share, the
widths and depths of its lot and its storeys. The types are described in `docs/surreal-buildings.md`.

1. Almost every side of a block in the Rows and the Slackworks has an impossible building, with ordinary ones beside it, and some long
   sides in the Rows have a second at a corner. The generator puts no street tree before one. About a third of the fronts of the Returns are impossible. A street called Ordinary Street has ordinary buildings alone.
2. The kinds are chosen for the whole town at once (`otherwiseKinds`), so that two of one kind stand far apart in one street. The
   generator prints how near the nearest two are. The kinds with the most triangles are marked `heavy`, and they are kept apart so that
   a street shows at most two or three of them. The most striking kinds go by the gates and the ends of the marvel streets.
3. The Returns rise towards their middle.
4. The crew deliver to an impossible building when its design has an entrance.

After the generator, run `make clearsigns ARGS=surreal-otherwise`, `make clearstops ARGS=surreal-otherwise`, the same with `DOORS=1`,
and then `make tractorturns ARGS=surreal-otherwise`, since the generator writes both files afresh. Without the first, some signs' posts
stand before doors (`test/doorways.ts`).

### Its theme, trades and goods

1. `src/city-surreal/surreal-style.ts` holds its colours. Sky blue, cloud white and apple green are kept for what is impossible.
2. `src/city-surreal/surreal-city.ts` holds its trades and goods. No sign says what the shop sells, by the Sign Law of its history. Its goods
   are ordinary boxes with odd contents and labels, and every other city takes them (`test/trade.ts`).
3. `src/city-surreal/surreal-theme.ts` and `src_world/designs/themes/surreal-build.ts` are its theme's hooks.
4. The courts' notice boards stand on the grass of its parks (`otwNotice`, `src_world/designs/dress/surreal-otherwise.ts`), and show the notices of its
   panel (`src_world/art/panel-surreal-otherwise.ts`).

### Its marvels

A **marvel** is the impossible thing that the truck drives through on the way from one quarter to another, and a **marvel street** is
the one-way street that belongs to it. The city file gives such a street its `marvel`, an id from `MARVEL_IDS`. The code is in
`src/city-surreal/`, in two parts.

1. **The way** (`MarvelWay` in `marvels.ts`) says where the truck is at each second of the marvel. `along` is its place on the street,
   which the journey and the map go by, and `pose` is where it is drawn, with its turn, its tilt and its size. The two agree at both
   ends of the marvel. A way draws nothing, because the journey is planned without any drawing code (`make headless`).
2. **The show** (`MarvelShow` in `marvel-show.ts`) is what is seen. It poses its models, moves the camera and says whether the town round
   it is shown. All of it is a pure function of the marvel's clock, so scrubbing shows the same picture.

To add a marvel, add its id to `MARVEL_IDS`, write its way and its show, and give it a street in the `OT_MARVELS` table of
`tools/otherwisetown.ts`. The street is straight and as long as the way's `length`. The show comes from a `MarvelMaker`, which yields
between parts so that the work can be spread over many frames, and draws with the materials it is given (`MarvelMats`).
One step of it should take at most about 3 ms on a Mac, since the runner takes a step in every frame.

Otherwise's programs all compile in the scene's `setup()`, whatever city the run starts in, so the truck never stops for them: the town's own 4
and the marvels' 45. `MarvelRunner.samples` runs every maker once and gives a stand-in of each kind of thing its show draws, and
`Engine.compileEach` draws the stand-ins one at a time. It lets the event loop turn after each new program, so that the scene's process can tell
the board it is alive. `Engine.keepPrograms` keeps the programs for the rest of the run, so later visits compile none. The programs of
Fizzlebury, Ravensgate, Kneadham and Futura compile there in the same way, and so do the 22 that the truck's cartoon, carriage and atomic looks need
(`lookItems` in `src/longday.ts`). Storybrook's and Overpost's need canvases, which exist only from the
first frame, so the picture holds at the road sign while they compile. The toolkit
gives loading and `setup()` 60 s together from 1.4.5 on, and gave them 15 s before. The editor's preview leaves the programs to be compiled as they are wanted.

While no show is on a marvel's street, rows of houses stand there. `MarvelRunner` makes them a step a frame, the street nearest the camera
first, and shows a street's houses once all of them are made. It starts a street `MR_NEAR` from the camera, so that they stand before the street comes
out of the haze. Those within `MR_GATE` of the gate the truck comes in by are made during the visit before.

`restingRuns` in `marvel-street.ts` says which of the houses have room. Each one stands clear of every other street and no nearer another marvel's
street than its own, so the rows behind two streets side by side never share their ground. At a corner where two marvels' streets meet, the one
with the lower id has the corner house.

### Its odd stops

An **odd stop** is a kerb stop with one impossible stretch in the middle of its chores. The truck, the driver and the goods are the
ordinary ones. `src/city-surreal/surreal-stops.ts` plans the three kinds and holds their camera (`oddShot`), and `src/crewodd.ts` draws what the
ordinary crew has no part for.

1. **`far`** is a pickup of something on the skyline: a water tower, a lighthouse, a belfry or a windmill (`FAR_GOODS`). The driver reaches out, takes it between two
   hands at the size it looks, and puts it in the truck. The camera looks past the truck's
   street side, over the open road, and traffic waits behind it until the load is in. The haze clears off the load as the driver brings it down. The camera then moves in on the truck's back
   to see it put in, and the piers it stood on, in the road ahead, are gone by the time the camera moves out again,
   to straight behind the truck and clear of the traffic that then goes by.
2. **`round`** is a drop of two loads or more. The driver carries a load in at the front door and walks out of the back of the truck with
   the next, until every load is in and the truck and the house have each other's doors.
   The truck keeps the house's door (`wears` in the journey's state) until it has given it back. Its leaves open and shut at the stops in between.
   The first later stop that suits is a `back` stop: an ordinary one where the truck's shutter hangs over the front door, and rolls up as the
   driver pulls the truck's own down. A truck that is changed for another takes the door with it. A truck that leaves town with the door has it turn back into the shutter on the
   road, once the camera has a good view of it.
3. **`wall`** is a drop at a front door that stands up the wall. The driver walks up the wall to it with the hand truck.

About one kerb stop in three is an odd one, and no two running are of one kind. `chooseOdd` in `src/journey.ts` settles it as the truck sets
off for the stop. It tries each kind but the last one, moves the truck's stopping place along the kerb to where the front door suits,
and writes the kind it finds room for in the stop's `by`. A visit's spec may set `by` itself. A driver never fetches one of `FAR_GOODS` the
ordinary way, because no job draws one where its pickup would follow another `far` stop.

`oddChores` in `src/chores.ts` says whether a stop has room for a kind:

1. All three need a truck without a trailer or a flat bed. `round` and `wall` also need a truck with a ramp.
2. `round` needs at least two trips' worth of a load that is carried by hand and is at most 0.65 m long and wide. The front door is near the foot of the ramp, up two steps
   at most. The driver shuts it from the pavement beside it, or from its landing where it is further back.
3. `wall` needs a load that goes on the hand truck, and a wall that the driver can walk up. `climbWall` in
   `src/city-surreal/surreal-climb.ts` finds one by building the houses there and feeling their fronts. The wall has to be one building's, tall enough
   for the house up there, flat to within 0.4 m, and in plain view of the stop's camera. Up to nine places along the front are tried, going
   away from the truck.

`make stage` plays one with `by=far`, `by=round` or `by=wall` among its words, and `VIEW=odd` gives it the stop's own camera
(the Makefile has a command for each). `test/surrealstops.ts` checks that feet, hands and loads line up and that nothing passes through
anything.

### Its camera

The camera in Otherwise's streets is chosen to show the town's impossible buildings while it moves and cuts little. `SURREAL_SIGHTS` in
`src/city-surreal/surreal-camera.ts` lists those buildings and says which part of each is the impossible one. A new impossible building needs
an entry there, or the camera takes no account of it. The director (`src/director.ts`) does the filming.

1. **On the road** one follow, `stroll`, stays behind the truck and a little over it, with the truck low in the frame and the street over it.
   It leans to one side to hold an impossible building in the frame, and `surrealLean` works out how far from the camera's place along
   the truck's path alone, so the camera holds still when the truck does. Close to a marvel the `high` follow takes over, as it
   does before the marvel's own camera.
2. **At a kerb stop** one camera across the street stays still from before the truck draws up until it has gone. `surrealStopView` picks its place
   once for each stop, by how much of the impossible buildings it shows and how clearly it shows the crew. The director still cuts to the cargo's
   close-ups, and to an odd stop's own camera and back. Docks, truck swaps and the start of a trip keep the cameras they have in every town.

The street scenes (`src/vignettes.ts`) are placed for this camera. While the truck drives through Otherwise, they are set down ahead of it on the
pavement to its left, which the follow shows far more of than the one to its right.

## Tractor-trailers' turns

A tractor-trailer never takes a move through a junction that would drag its trailer across a
corner. Its trailer's axles are 10 m behind its kingpin (`KINGPIN_TO_AXLES` in `src/truckspec.ts`), and
on a turn they cut inside the path the tractor drives. Round a grid city's square corners, its
turns swung wide (`src/route.ts`), they clear every corner. In organic and warped towns they
run over a corner's sidewalk on many sharp bends (which the route counts as going straight on) and
on some odd-angled rights, and a tractor goes round those by other ways.

`tools/tractorsweep.ts` decides which moves are banned. It drives each move on the path a tractor's
route gives it, in from just past the junction before, its trailer swung as `hitchStep` in
`src/journey.ts` swings it, and bans the move if the rig comes more than 0.3 m into a block or
passes through anything on the pavement near the junction. The city file lists the banned moves
(`noTractor`), so the scene does no sweeping. `planRoute` keeps a tractor's routes off them, and a
tractor's jobs go only to blocks it can drive to and away from (`tractorReach` in
`src/citygraph.ts`); `tools/tractorturns.ts` reports what each city leaves it.

The trailer is 10 m from kingpin to axles because at that length the grid cities need no bans at
all, but for New Harbor City's 32, and a tractor still reaches 99.8% of the catalogue's street
directions, and 96.5% in the city that loses most. With its 13.2 m box the rig is 18.2 m overall,
still the longest vehicle in town. The 26 ft box truck is 11.35 m (`truckExtents` in
`src/truckspec.ts`). The trailer was 13 m from kingpin to axles, a 53 ft trailer, and two things
made that length unworkable. The sweep banned 1,119 to 2,063 right turns in every city, nearly all
of them. Even then, a move clear on its own could hit a pole as part of a route, because a turn just
before or after it changed its path, and sweeping each move in those contexts took over 20 minutes
for an organic town.

## Maps

Each city's and each road's layered SVG map is drawn into `build/world/maps/` whenever the packer
writes a new world. `make maps` draws them again after a change to how they are drawn, with
`ARGS="metro-midtown r40"` for some. A map is a view of its data,
drawn at 1 SVG unit per metre in world coordinates, and nothing reads it back. Its markup layer is
for notes to whoever edits the file. The maps are build output: a city's runs to a few MB, too
much to commit.

A city's map has these layers, each a top-level group that Inkscape and Illustrator open as a
layer: ground and districts, water and shore, streets and pavements, street names, junction
controls (with every signal pole and stop sign), lots, buildings, sites, doors, trees and parks,
street furniture, freeway and elevated lines, gates (each labelled with its road and neighbouring
city), pinned dressing (empty, since no city pins any) and markup. Each item carries its id in the
city's data as its SVG `id`, so markup can be traced to exact streets, lots and buildings.
Otherwise's buildings layer also has, in blue, the houses that stand on the marvels' streets while
no show is on them. They are in no city data, so the map builds them as `MarvelRunner` does.

A road's map has layers for its land, the road, set pieces, signs, trees, other items, the lines of
poles, pylons, turbines and fences, and markup. The world map shows only the graph: one node per
city, labelled and coloured by style at its place in `src/world-roads.ts`, and one line per road,
labelled with its id and length.
