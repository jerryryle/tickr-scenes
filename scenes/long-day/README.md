# Long Day

A delivery truck's working day, rendered in 3D (three.js): city legs, country runs, loading docks,
traffic and weather. Imported from the v135 source export.

```bash
make         # -> build/scene/
make check   # type-check, load-test and run the tests
```

Every `make` command in this README runs in this folder (`make -C scenes/long-day ...` from the
repo's root), and everything it builds goes into `build/` here. `Makefile` lists Long Day's own
targets, and `../../scripts/scene.mk` lists the ones every scene has.

## Source

Every city is a catalogue city: a folder in `src_world/city-<style>/` listed in `src/world.ts`
(`docs/long-day-cities.md` describes how cities work, `docs/building-tables.md` how the street buildings are carried, and `docs/positions.md` the frames a position
can be given in). `src/cityfile.ts` reads a city file into its street
graph. Country roads join the cities' gates in a fixed world graph (`src/world-roads.ts`, drafted
by `tools/draftworld.ts` with `make draftworld`), and `src/visits.ts` plans each journey along it:
which city comes next, by which road, and so which gate the truck leaves and enters by.
`test/world.ts` checks the graph and runs the planner over many journeys. Each road has a map of
its own in `src_world/roads/` (`src/roadmap.ts`): its shape, heights, land, set pieces and every tree,
rock, pole and fence beside it, the same whichever way it is driven. `CountryRoad` in
`src/country.ts` drives a road's map from either end, and `src/countryworld.ts` draws it in the
map's coordinates (docs/long-day-cities.md, "Road maps"). A visit's spec can change the events of
the drive out of it (`driveOut` in `src/visits.ts`): it can drop the map's herds, tractors, work
zones, weigh stations and rail crossings, add its own under the drafter's rules for each kind,
open or shut a weigh station, and fix when oncoming cars meet the truck. `editDrive` in
`src/country.ts` applies it to that drive's copy of the map, and `make run TEST=scenarios
ARGS="--roads <city id>"` lists a city's roads with their pieces. `tools/draftroads.ts` drafts a
road's map from the generator's rules (`tools/roadgen.ts`):

```bash
make draftroads   # a map for every road that has none (ARGS="r12" drafts r12 again)
```

Five styles remake everything near them, the trucks included: the whimsy city, the Victorian city,
the sketch, the pop-up town and the World's Fair. Each of these **themes** keeps its per-frame
work in one module (`src/city-<style>/<style>-theme.ts`), and `src/longday.ts` calls all five at
fixed moments of the tick and the frame through the list in `src/theme.ts`. A theme reads how far it has reached the
truck (`Journey.themeReach`) and sets its looks from that, so a theme that is not near sets them
back to plain.

Each theme also has a record of what it brings to a city besides its palettes: its landmark, whose
trades fill it and what they are called, the freight it sends and is sent, and its traffic. The
record lives in `src/city-<style>/<style>-city.ts`, is typed in `src/citytheme.ts` and hangs off
its style as `CityStyle.theme`. The plan, the facilities, the journey and the traffic read it, and
take their plain path in a city whose style has none.

What a theme draws in a city in place of the shared builders' pieces is a set of builder hooks, in
`src_world/designs/themes/<style>-build.ts`, typed in `src/themebuild.ts`. A hook is either a
drawer (a streetlight, a stop sign, a block's back building) or a trait the shared builder asks
about (no cul-de-sacs, closed garage doors). The chunk builder hands the set for the city it is
building to `setCityStyle`, and the builders read it as `CT` from `src/palette.ts`, beside the
style itself (`CS`). A hook a theme leaves out takes the shared builder's own path. The record and
the hooks are kept apart because the plan, the facilities and the journey read the record without
importing any builder.

A city is planned by `CityPlan` (`src/cityplan.ts`) and drawn a chunk at a time by `src/city.ts`,
which draws each block from the recipes its city's contents file lists, except the freeway's
interchange block (`src/interchangebuild.ts`). The streets come from `src/citystreets.ts`, and the
districts' buildings, park stands and warehouses come from `src_world/designs/shared/`. The rules that
drafted the contents, lot cutting among them, are in `tools/ruleblocks.ts`, which only the drafting
tools load. A dock site comes from `src/docksite.ts`, the entrance doors from `src/doors.ts`, and
the countryside round the town from `src/outskirts.ts`. The pieces they all share, such as trees,
frontages, door spots and paving tags, are in `src/citykit.ts`.

Every road has a roadside attraction of its own (`src/attractions.ts`) with a painted sign for it
(`src_world/art/attsigns.ts`), as docs/long-day-cities.md, "Road maps", describes. The viewer (below) shows
each road's attraction from its car park, as a driver comes up to it, its sign as a driver reads it,
and its sign's painting alone:

```bash
make view VIEW=attractions   # also attractions-approach, attraction-signs, attraction-paintings
```

### The viewer

`make view` builds any of the scene's things by name and films it (`tools/view.ts`), in place of a
test scene for each. VIEW lists the shots, separated by `;`: a subject's name, its parameters as
`key=value` words, and after a `|` the shot's label. A model subject stands on its own on a field,
the camera round it at `az` degrees from its front, `d` away and `h` up, looking at the point `lx`,
`ly`, `lz` from its middle; `cam=` picks one of the subject's own named views instead, and given
no camera it is shown from four sides. The `drive` subject is a place on a country
drive with everything the drive builds round it. A preset's name stands for a list of shots, and
the parameters written after it apply to each. `tools/view/spec.ts` defines the grammar, and each
area's module in `tools/view/` lists its subjects and its presets' file beside it. `night=1` lights
the lamps, `SEASON` sets the season and weather of a drive's cities, and `VIDEO=1` renders a clip, each shot
running `secs` seconds:

```bash
make view VIEW='pylon; billboard over=1 night=1; drive drive=A piece=bridge az=-128 d=14 | the abutment'
make view VIEW=roadside   # every roadside thing on a country drive; drive-<x> presets look closer
make view VIEW='drive-rocksponds' SEASON=winter/snow
make view VIEW='turbine az=-63 d=67 h=-37 ly=-8 secs=4' VIDEO=1
```

It writes `build/view/view.png`, each shot's still labelled under it, or `build/view/view.mp4`. A
subject name it does not know stops it with the list of those it does.
 Each city of a journey is a visit:
its city, its way in, and seeds for its jobs, its dressing (traffic, pedestrians, parked cars and
boats), its vignettes and its drive out. A test may build any visit (the `visits` option of
`Journey`, `VisitSpec` in `src/visits.ts`), and a test render its first ones (`make shot`, whose
run spec is described in `tools/run/spec.ts`):

```bash
make shot RUN='visit=city=coastal-seacliff,truck=tractor,season=winter,weather=snow'
make shot RUN='visit=city=metro-midtown+city=brick-ironworks,arriveBy=r40'   # two visits: midtown, then along r40
make shot RUN='scenario=mattress-drop view=crewQ' VIDEO=1   # a named scenario (src/scenarios.ts), from just before its stop
```

`make buildings` shows a city's own buildings, each one alone on a plain ground from its front left,
its front right and its back (`tools/buildings.ts`). A drawer's faults show there, since no
neighbour, tree or truck hides a wall. `TYPES` names building types or single buildings by their
place in the city file (`<block>/<side>/<a0>`), `EACH` is how many of a type to show, and `LOOK=close`
or `LOOK=high` looks at the lower floors or down on the roofs. `LOOK=far` shows the buildings as they
are drawn from afar, without their fine pieces. A whole town takes about 25 seconds:

```bash
make buildings CITY=port-rainier-bay                            # five of every type
make buildings CITY=port-rainier-bay TYPES=liftedroof EACH=12   # more of one type
```

It writes labelled sheets to `build/buildings/<city>/`, or to the folder `BUILDINGS_OUT` names.

A spec can also fix the visit's stops, freight, snow and hour, and a visit captured from any seed
replays from its spec alone (docs/long-day-cities.md, "Visits").

`make cityseeds` lists journey seeds that start in each city, as a Markdown table to paste elsewhere
(`tools/cityseeds.ts`). The seed decides the first city and the board's date decides its season, so
a seed starts in the same city all year. Each season has a column because the weather a seed brings
changes with the season, and the table names it beside each seed:

```bash
make cityseeds           # three seeds a season -> build/cityseeds/cityseeds.md
make cityseeds SEEDS=5
```

`make` also writes the table of seeds to `build/world/maps/cityseeds.md`, beside the maps, whenever the built
scene changes.

A board's run is reproduced from the one line the scene logs as it starts: its seed, the journey
time it starts at, the board's local clock then with its UTC offset and time zone, and any setting
off its default. The street life follows the clock's local hour, so the same seed started at
another time of day plays differently. `make replay` takes that line and the board's local time of
a moment, plays the run headless up to it (`tools/replay.ts`), and renders the visit the moment
falls in from its spec, round the moment, with tickr-scene's `--clock`, `--tz` and `--env-file`
set as the board had them:

```bash
make replay LINE='Long Day: seed 1003465371, starting at journey time 0.0s, clock 2026-11-27T19:00:00-08:00 America/Los_Angeles' AT=19:35   # -> build/replay/replay.mp4
```

A city file holds
the city's streets, gates and blocks, and its contents file beside it lists everything that
stands on them. `tools/draftcities.ts` drafts new city files with the
generator, and `test/catalogue.ts` checks every city loads, reads back as written and is fit
for play:

```bash
make draft ARGS="metro 40"   # five new metro cities into src_world/city-metro/ (never overwrites)
```

Every build that packs a new world draws each city's and each road's layered SVG map
(`tools/mapsvg.ts`) into `build/world/maps/`, to open in an editor and mark up on its markup layer: the plan's blocks, streets, junctions, sites
and gates, and the lots, buildings, trees, street furniture, signal poles, stop signs and doors where
the city's builders put them (`PLACED` in `src/placed.ts`, `PAVEMENT` in `src/decor.ts`). The
street furniture, signal poles, stop signs and facilities' front doors come from the city file,
and so does everything else that stands on the layout, as recipes in the city's contents file
beside it (`src/contents.ts`; docs/long-day-cities.md, "City contents"). The scene carries every city
and road packed in one binary asset and unpacks one only while it uses it: `tools/pack.ts` packs
them into `build/world/` before every build (docs/long-day-cities.md, "How the scene carries the
cities"). The maps are build output, too big to commit, and nothing reads them back. `make maps`
draws them again after a change to how they are drawn. The packer writes the world's statistics beside
them, in `build/world/maps/worldstats.md` (`tools/worldstats.ts`): how many cities, buildings, streets,
trees and more the files list, in all and city by city. It does so only when run with `--stats`, as
the Makefile runs it. The triangles in each city are counted by drawing all of it, which no build does:
`make citytriangles` counts them (`tools/citytriangles.ts`).

```bash
make maps   # every city's and road's map; ARGS="metro-midtown r40" for some
```

`src/citygraph.ts` is the city as a street graph: intersections, straight streets, the blocks
they enclose and each block's faces along its streets (a face's frontage frame, `facePt`, is
where everything along a street is placed). The generator that drafts a city's file lives in
`tools/` and is not part of the scene (`tools/generatedplan.ts`, `tools/citygen.ts`). From a seed
it lays out the
square grid; one bent out of square, with dropped streets, rivers, superblock parks, diagonal
avenues, old towns, sweeping avenues, radial circuses and one-way roundabouts (where traffic
yields on entry); or, in towns without a freeway, an organic town with no grid at all (a relaxed
Voronoi of streets), which may have a river winding through it (a chain of its cells turned to
water, bridged every third crossing or so) and a roundabout or two (the cells round each laid out
so its streets in run long enough). Each style has its own odds for the three (`layouts` in `src/styles.ts`).
Outside the grid's own cities, most junctions among houses and parks are all-way stops: the
truck and traffic stop at the line, wait a moment, then go in turn. Sites (docks, garages,
rental lots, stands) are drawn on any block with room for their 42 m layout, anchored to one face
and turned to it, with lots filling the rest; curved streets are chains of straight segments. A
big block's middle, past its lots, is filled for its district: set-back towers downtown; car parks
(with cars in) and trees in planters commercially; sheds and stacked containers in industry; and
where people live, a fenced back garden behind each house, with trees beyond. Routing, signals,
traffic, the crowd and the city's drawing all work from the graph.

The generator's outline (`tools/outlinegen.ts`) shapes each town. Every layout is laid over the
whole square, then `trimToOutline` (`tools/citygen.ts`) cuts it back: each side's land edge stands in by up to a block
and a half (long, gentle swells, none where the freeway, an elevated line or a cable car runs out
of town), and every coastal and port town has the sea along one side, always the side on the
left of the way in, its shore 1 to 3.5 blocks in with bays and headlands. The gates keep their
twelve slots and outer ends; each gate's street runs straight in from its outer end to wherever
the streets begin, and a gate on the sea side (or out in the sea) is closed, which the way out
of town skips. A port's shore is a stone quay with boats and piers on piles; a coastal town's a
sandy beach below the promenade, with lifeguard towers and, in summer, umbrellas. The sea is one
plane under the town, and the land round it (the outskirts) stops at the water. In about two cities in three,
downtown's streets are one-way, alternate lattice lines each way (`oneWays` in `tools/generatedplan.ts`,
kept only where the network stays strongly connected): traffic keeps to the right half, and the
other half is a green bike lane and a loading lane of parked vans and cars. Sites never face the
far side of a one-way street, whose kerb the truck can't drive along. Downtown and commercial
kerbs have a loading zone where the truck stops; some avenues there have a planted median; the
most central kerb-only block downtown is a plaza with a fountain; big residential blocks may
have a cul-de-sac with houses round its turning circle; and a river town's bridges have parapets
and lanterns, its quays railings and benches, and boats lie moored along them. To see a journey's layouts
from above:

```bash
make citymap SEED=11 CITIES=4   # -> build/citymap/city<N>.png
```

Some cities are hill towns, whose ground climbs. docs/long-day-cities.md, "Hill towns", lists
them, and Millbrook and Ravensgate are two. Millbrook is a terraced hill:
its level contour streets step up to a summit plaza 38 m above the rim, with climbing streets
between them, and each block between two terraces has a row of shops and houses along each street
and houses on stone foundation storeys on the slope between. Ravensgate is a crag over its river,
with a level esplanade along the crest at 30 m, Undercliff at 8 m under the rock face, rows
stepping down the south flank, a castle on a level pad on the rock among boulders, and downtown on
the level foot. A hill town's city file
(format 2) gives each junction a height and carries the land's height field. Its streets ease between
their junctions, and the countryside round it rises into hills. Every stop stands on level ground.
`CityPlan.ground` (`src/ground.ts`) answers the ground's height anywhere in a city, and in every other
city it is flat. docs/long-day-cities.md, "Hill towns", describes the towns, the height model, how
heights reach the drawing and the vehicles, how a hill town is edited, and the tests:

```bash
make run TEST=hilltowns                          # check every hill town's files
make run TEST=hilltowns ARGS="port-ferryport"    # check one
```

Every road is paved by the ground's shader. A modern city's roads, lots and freeway ramps are
asphalt, and its sidewalks and driveways are concrete laid in slabs (`applyModernPaving` in
`src/paving.ts`). The asphalt is worn in patches and grained, with now and then a repair patch and,
more rarely, a faint stretch of sealed cracks. The country road between the cities is asphalt too, with gravel
shoulders. Near Ravensgate it turns to macadam, near a whimsy town to that town's candy
cobbles, near Inkwell to paper drawn in ink, and near Storybrook to the town's black paper road. In the rain the paving darkens, shines with the sky and holds puddles. The Victorian and
whimsy cities pave their own streets in setts and candy cobbles, described with each city below.
Storybrook's roads and pavements are plain paper with no paving pattern (`KG_STREET` in
`src/city-popup/popup-street.ts`).

`src/main.ts` is the entry; the other modules in `src/` are pulled in through its imports.

The journey (`src/journey.ts`) and its street life (`src/life.ts`), with everything they import,
run without drawing anything, so tests and tools can play them in Node. `make headless`, which
`make check` runs, bundles each with three.js cut down to its maths classes
(`../../scripts/three-math.ts`) and fails if its imports reach any rendering code. What the
simulation and the drawing code both read lives in modules of its own. The trucks' dimensions are
in `src/truckspec.ts`, each cargo's shape is in `CARGO_SHAPES` (`src/cargo.ts`), the freeway's
geometry is in `src/freewaygeom.ts`, and the lights' timing is in `src/signals.ts`, which
`src/signallamps.ts` draws. The kinds of vehicle in traffic are in `src/vehiclekinds.ts`, and
people's poses and clothes are in `src/bodies.ts`. Main makes each part of street life and its
view apart and draws one with the other every frame: `src/trafficview.ts` draws the traffic, the
crowd draws into the figures `src/crowdview.ts` makes, and `src/ambient.ts` draws the blimp that
`src/blimp.ts` steps. The front doors, pavement furniture and parked vehicles that the city's
builder finds reach the simulation through probes (`src/cityprobes.ts`). The scene passes them to
each journey as a constructor option, with any visit specs (`JourneyOptions` in `src/journey.ts`).
The scene also passes them to each crowd, whose vignettes read them (`Crowd` in `src/crowd.ts`).
`src/grid.ts` and `src/facadetiles.ts` hold constants that other modules use while loading, so
they import nothing (most of the city, journey and rendering modules import each other in a
cycle, which is fine for code inside functions but not for top-level initializers).

A window's blind, curtains, sky and goods are drawn by the facade material (`src/facade.ts`), one room at a
time, so the windows of one wall differ although they share a picture in the atlas. The atlas holds plain
glass, and `FACADE_PANES` in `src/facadetiles.ts` says where each picture's windows are. A shop has one of
seven kinds of window: plain glass, a half curtain, posters, one large thing, a low backdrop, small goods on
shelves or a drawn blind. Never paint goods, blinds or glints into an atlas tile, since every bay of every
city that uses the tile would show the same ones.

`src/cars.ts` holds the car models (sedan, hatchback, wagon, SUV, pickup, van) that every car
in the scene uses: traffic, oncoming and freeway cars (`CarFleet`), and parked cars baked into
static geometry (`parkedCar`). Draw new cars with these rather than building them in place.
The viewer lines them up (and a parking garage) for a close look: `make view VIEW=showroom`.

`src/traffic.ts` drives the cars, and the truck takes part as one more road user. Each vehicle
books its way through a junction before it crosses the line: its path through as a footprint,
and a conflict zone with every earlier booking it comes near. Later bookings wait short of a
zone until the earlier vehicle has left it, so the order of bookings is the order of right of
way and nobody waits on each other. Who books when follows the rules of the road: with right of
way (straight or right on a green, on round a roundabout; the truck any way on its green, the
lights held for it, and at an unmarked junction) a vehicle books on its approach; giving way (a
left turn on a green, right on red, an all-way stop once stopped, joining a roundabout) it books
at its line once the bookings ahead leave it a gap.
The truck's footprint is its body's real sweep (the nose swinging wide, a trailer cutting in),
and it waits its turn behind a car holding at the line in its lane. Where the next junction's line
lies inside the one it is going through (close junctions in an organic town), it books the two
as one. Drivers follow with the IDM,
each with their own following time, gap acceptance and pace. Pedestrians cross in the same
system: cars give way to anyone on the crosswalk ahead, people wait for a gap in the traffic
before stepping out (at a light, on their green, for cars turning across), and someone about to
walk into a vehicle stops. The journey's driving asks street life
(`src/life.ts`, `truckStop`) where to stop: short of people, vehicles in its body's way ahead
(its trailer's too), its booking's zones, and, pulling out of a dock, a gap in the traffic it
joins, waiting with its nose 3 m clear of the lane (after 12 s, before a gridlock would honk, it
noses out and the traffic stops for it; that wait is no gridlock). So the journey depends on the
street life, and scrubbing replays both together.

Nothing tries to untie a gridlock. Held standing in the street 14 s the truck honks, to no avail;
held 30 s, `src/clowns.ts` sends in a troupe of clowns. They run in along its way from out of sight,
crowd round whatever holds it up (a car, a bus, someone on foot: what comes into its way first, or
the car its junction booking waits for), lift it over their heads and carry it off along the
pavement and out of sight, where they and it vanish in a big burst of confetti, in case the camera
does see them; still held, they come back for the next thing. They
and their load go through anything in their way. The director films the rescue in one held shot
(`director.ts`, beat "clowns"). `test/gridlock.ts` replays cities that once held the truck for good.

`src/boats.ts` holds the boat models in the same way (a motor cruiser, a narrowboat, a sailing
yacht, a rowing boat, a canoe, a kayak and a jet ski, their hulls lofted through stations): the
boats moored along a river town's quays, the upturned rowboat by a bait shack, and the boats
carried as cargo; the car ferry (`ferryModel` in `src/countryworld.ts`) lofts its hull with the
same code. The showroom's last frames line the boats up afloat and ashore, then show the ferry.

The whimsy city is a fantasy town, visited like any other catalogue city. Its town is
built in `src_world/designs/themes/whimsy-buildings-town.ts` and its knitting works in `src/city-whimsy/whimsy-landmark-knitting-works.ts`.

Its roads are candy cobbles in herringbone with polka-dot centre lines and pink zebras, its
pavements, plazas and paths are fish-scale tiles, and the street has shepherd's-crook lamps and bunting strung with festoon bulbs, and the road in passes under a
corkscrew arch with the town's name hand-lettered on its board. Nothing modern stands in them. Its
signals are candy poles with a lollipop of gumball lamps and a lettered board naming the cross
street, and its pavement furniture, avenue medians and plaza are its own: a squirter in each
hydrant's place, striped barrels, curl-backed benches, post pots, paper kiosks, candy posts,
toadstool shelters and hoop racks, each on the footprint of the piece it replaces
(`src/city-whimsy/whimsy-street.ts`). Now and then the Very Long Scarf hangs across a street
in place of bunting, and a patchwork balloon drifts over the town in place of the blimp.

The ground's shader draws the cobbles and tiles (`applyCandyPaving` in `whimsy-street.ts`), as
it draws the Victorian city's setts. In the rain the paving darkens and shines with the sky, and
round puddles stand on it, each ringed in pink, mint or butter, with a faint rainbow in the water
and raindrops ringing it.

Its plainest buildings are bent towers of
round or square pods under onion domes, bulbs and curly chimneys, propped on crutches where they lean furthest, with a town clock facing
the plaza. Its shops stand in crooked rows under bell-cast roofs,
its houses are pods and crooked gables with dormers behind picket fences, its works are boarded
sheds under striped barrel roofs with silos and yards of barrels, spools and crates, and its parks
have carousel kiosks and toadstools. A building has two candy body colours, and the deeper accents go on its
trims and roofs, its awnings and the trees' crowns (`WH_BODY` and `WH_ACCENT` in
`whimsy-buildings-town.ts`). Their walls are facade tiles (`facadePrism` in `src/facade.ts`), so
a chunk costs about what other cities' chunks cost. Its trees are tufts, pancakes, droops and topiary, and its country
rolls away in striped hills.

Its light is its own across the day. `Atmosphere.update` in `src/atmosphere.ts` blends in a
whimsy sky, hemisphere light, moonlight and night haze by the trucks' toon weight, so the night
is indigo and lit from a lilac sky, dawn is salmon and golden hour apricot, and a big butter moon
hangs low. Its lamps glow in their own glass colours (`WH_GLOW`), and its windows glow candle, rose
and butter with its shops' always lit (`WHIMSY_WINDOW_KINDS` in `src/facade.ts`).

The drive to a whimsy city changes the land slowly over its whole length, where other drives
change it around their middle. The road's map holds how much of the whimsy there is every 10 m
(`whimsy`, drafted by `tools/roadgen.ts`). From soon after the last city the real land brightens, and
candy-coloured crowns and the odd whimsy tree turn up among its own trees (`whimsyLook` in
`src/countryworld.ts`). Patches of whimsy land grow more common and the hills and sky come round,
until the arrival straight is all whimsy. Leaving one, the drive runs the same way in reverse.
Where the whimsy passes half (`WHIMSY_MODERN`), the road drops its modern dress as it does near
the Victorian city: it turns plum with polka dots, its poles, pylons, turbines, silos and billboards
go, its distance boards are the town's magenta, and what comes the other way is the town's
contraptions.

The trucks go cartoonish along with the land. `makeToon` in `src/truck.ts` builds the cartoon as
morph targets the first time a truck needs it, using the rounding in `src/toontruck.ts`. The cab,
hood, box or trailer is rounded off at the edges and puffed out, the cab is taller and the hood
shorter, and big round headlamps stand on the nose. The tyres are fat on pink rims and the trim is
plum and gold. A gold wind-up key grows on the roof and turns as the truck goes, and the body
pitches through a spring, squats and dives with an overshoot, and squashes as it pulls away. The
box's back, doors and floor and the wheels' places stay where they are, so docking and loading work
the same. Parked fleets are baked the same way (`src/fleet.ts`), and
`make view VIEW=toons` shows each model at none, half and all of it.

Its people dress for it (`whimsyPerson` in `src/figure.ts`): accent-coloured clothes, striped
stockings, smocks and bell skirts, long upturned shoes, round and lanky figures, and a hat or hairdo
of their own. They walk a cartoon's springy walk and fidget while they wait, and their tassels,
springs and scarves swing as they go (`walkSwing`, `standIdle`). Nobody jogs or carries coffee, the
seller has a candy-floss cart and the busker a tuba, and children are about. The crew wear
whimsy dress there in the Ryder colours, the driver a tailed navy coat and a striped stovepipe,
the mate a striped jumper and a tasselled cap (`WHIMSY_DRIVER`, `WHIMSY_MATE` in
`src/character.ts`), and walk with a bigger bounce. The goods they carry settle a beat after their
steps, and the lollipops, balloons, gumdrops and cloud cushions move in their hands (`src/loads.ts`).
`make view VIEW=whimsypeople` shows the people and the crew, and
`make stage STAGE="box16 lollipops drop whimsy"` a whimsy stop. Four vignettes are found only
there: a knitter, a fluff-bird on a crook lamp, a pet on long legs and someone balancing a stack of
hats. The vignettes that need a modern street's trades or kit are kept out (`WHIMSY_OUT` in
`src/vignettes.ts`). Its traffic is its own contraptions and cartoon Ryder trucks. The
contraptions are a hamster wheel, a walking strider, a caterpillar bus, a pogo hopper, a unicycle
tower, a balloon, a spinning teacup and a snail (`src/whimsyvehicles.ts`). Each is posed from how
far it has come, so scrubbing replays them. The legged ones keep their feet planted on the road
while the body goes over them (the strider's legs reach by two-bone IK), and each rig carries a lamp
that lights after dark as a car's headlamp does. `make view VIEW=whimsyrides`
shows them, and a test render's `view=traffic` follows them in the scene.

One block is the knitting works (`CityPlan.worksBlock`). It is a shallow van dock under a
barrel-roofed spinning hall, with its process laid out in the yard beside it. The process runs from
an orchard of white tufts to spools on the hall's front and a knitting head on its roof.
`KnittingWorksFx` poses its moving parts by scene time, all from one angle, as the steam brewery's
are: a kettle engine at the hall's end drives the spools by a belt and gears, and the knitting head,
its governor and its knitted tube turn by fixed ratios from them. The yard runs on a 12 s cycle in
which the gantry's claw picks a tuft, drops it down a chute, and the next bucket of the elevator
carries it up to the hopper. Its dock is a whimsy one (`whimsyDock`), with lanterns between the
bays, and its dye vats, sign and stacks glow after dark. The director holds a wide shot of the works
as the truck pulls up.

Its streets follow the town's history (`docs/histories/fizzlebury.md`). `tools/fizztown.ts` puts a building of the
history's types on each lot, by the lot's zone and by how far it is from the Kite Meadow, and `make fizztown` runs it.
`src_world/designs/fizz/fizz.ts` holds the parts the new buildings share, such as the door, the windows and the bent teardrop.
`src_world/designs/fizz/houses.ts`, `src_world/designs/fizz/dreams.ts`, `src_world/designs/fizz/towers.ts` and `src_world/designs/fizz/works.ts` draw the new types, and
`src_world/designs/fizz/plain.ts` draws the plainest ones, most of them with the functions named above. No building wears a hat apart
from a handful of hat houses and the top hats in the Queue. `make view VIEW="fizz types=knothouse"` shows a type.

The Flummox lies asleep in the Kite Meadow (`src/city-whimsy/whimsy-landmark-flummox.ts`). A `flummox` row in the
meadow's contents says where. Its paws, tail and lanterns are in the block's own mesh, and `FlummoxFx` poses its
body, one ear and the curl of its tail by scene time, six breaths a minute, so scrubbing replays it.
`make view VIEW=flummox` shows it.

From more than 110 m away the town's lamps, signals, furniture, emblems and doors are drawn without their small
parts (`Batch.fineFrom` in `src/geom.ts`).

The town has trades of its own and none of any other city's. They are the wh facilities in
`src/facilities.ts`, such as a gumdrop mill, a hat stacker, a cloud laundry, a trufflunk grove and
pod houses, and a whimsy city draws them by district where every other city draws the rest
(`facilityAt`). Each trade has an emblem of what it makes over its front door, standing on a curly
bracket out from the wall with a lantern under it, and a home has a striped letterbox beside its
door (`src/city-whimsy/whimsy-trades.ts`). The emblems that move (the gadgetry's cogs, the
pinwheel, the wind-up key and the cuckoo) are drawn by `TradeSpinners`, one instanced mesh for each
kind of moving part across the loaded chunks. `make view VIEW=whimsyfacilities`
shows every trade's frontage close up, each drawn by the function the town uses for its district. docs/long-day-cities.md, "The whimsy city's trades", says
how they were laid on the four towns.

Every job in a whimsy city goes between its trades and the works, with its own goods
(`WHIMSY_TOWN` in `src/cargo.ts`), carried by hand, on the hand truck, rolled or lifted between two.
The works ships bolts of knitting and cloud cushions, and the city after a whimsy one arrives
with a load of one or the other (`freightFor` in `src/journey.ts`). The city before one brings in
sugar, wool or empty jars (`WHIMSY_FREIGHT_IN`), picked up from facilities every other city has.
`pickCargo` draws the whimsy's goods only when its caller asks for them, and only a whimsy
city's job picks ask. `test/themecargo.ts` plays journeys through one and checks every pickup and
drop, and `make view VIEW=wonders` shows the models.

`test/whimsy.ts` checks the frequency and the works; to look at it:

```bash
make shot RUN='visit=city=whimsy-fizzlebury view=works at=120'
```

The Victorian city is Ravensgate, a gaslit town of about 1850 to 1900 (`victorian` in
`src/styles.ts`, `src/city-victorian/`). Nothing in it is modern: every block is lotted with period
buildings and every facility but its brewery is a kerb stop, so it has no docks, yards, garages,
containers, car parks, painted lines, cars or modern signs. Its trades and streets have period
names (`VIC_LABEL` in `src/city-victorian/victorian-city.ts`, the city file).

1. Its street fronts follow its history (docs/histories/ravensgate.md). `src_world/designs/raven/old.ts`,
   `src_world/designs/raven/wynd.ts`, `src_world/designs/raven/homes.ts`, `src_world/designs/raven/grand.ts` and `src_world/designs/raven/works.ts` draw
   them, and `tools/ravenstown.ts` says where each type stands. `victorian-buildings-town.ts` draws
   what is left between them, and the period buildings of a Victorian town without a history: terraces with bays and area railings, shop
   rows and pubs, banks, a department store and Gothic chambers downtown, chapels and merchants'
   warehouses in the block middles, walled yards with stables behind the shops, warehouses with
   hoists, mills with chimneys, back yards, railed parks and a toll lodge on every road out. A
   church, a town hall or a grand block is drawn only on a block middle of 26 by 14 m or more,
   which no catalogue city has (`vicTower`). Its facade tiles are the `VICT_` ones in `src_world/art/facade.ts`,
   and its skyline is the `spires` backdrop. Its streets are built up to their corners
   (`buildLots` in `tools/ruleblocks.ts`). A corner holds one building fronting both streets
   (`vicCorner`). It is a pub, shop or bank with its door in a canted corner, or, where people
   live, mostly an end house of the row turned to face both streets.
2. `victorian-street.ts` draws its street pieces: gas lamps, the signalled junctions' Westminster
   semaphore columns and point-duty constables (`src/signals.ts`), and the period street furniture
   (`src/decor.ts`). Its roads are granite setts and its pavements York stone. Its gas lamps glow
   a dim orange (`VIC_GASLIGHT`) and light less of the street than electric ones (`lampPool` in
   `src/atmosphere.ts`), and its blank walls carry painted advertisements.
3. `victorian-vehicles.ts` holds its traffic, which is all horse-drawn but the odd penny-farthing
   and traction engine; `src/horse.ts` is the horse every one of them uses.
4. `victorian-landmark-steam-brewery.ts` is its landmark, the steam brewery on
   `CityPlan.worksBlock`, with its beam engine, kiln cowl and rolling casks moved by
   `SteamBreweryFx`.

Ravensgate's junctions are controlled as a town of about 1870's were. A few of the most central
downtown crossroads keep a semaphore column for each approach, after the one-off signal at Westminster
in 1868. As Ravensgate is a hill town, its downtown lies on the level foot under the crag,
and two of its crossroads keep semaphores. The other busy junctions have a police constable on point duty in the middle: those at a
gate, those with downtown on a corner, and crossroads on a street that runs out of town with shops
on two corners. He works the same signal phases the columns do and is posed by the same lamp tags,
facing the traffic he holds with his right arm raised and waving the rest on with his left. Every
other junction is an all-way stop with nothing drawn, where traffic gives way in turn. The split is
written into the city file by `tools/vicjunctions.ts` (`make vicjunctions`), which
keeps a junction's poles only where it keeps its semaphores.

The trucks become horse-drawn carriages there, and on the drive to or from it over the 40 m or so
where the road's `period` passes a half (`CountryRoad.themeAt`, `CARRIAGE_BAND` in `src/carriage.ts`).
Near Ravensgate the country road loses its markings, poles, pylons, turbines and billboards, its
signs are finger posts, and the oncoming traffic is horse-drawn. Its people dress for the period
(`FIG_STYLE.theme` in `src/bodies.ts`), the crew as carters (`src/character.ts`), and it has
vignettes of its own (a lamplighter, a chimney sweep, an organ grinder and others). It carries
only period goods (`VIC_CARGO` in `src/cargo.ts`, `test/themecargo.ts`), by hand, sack truck or team
lift, and the city after it gets the brewery's barrels. To look at it:

```bash
make shot RUN='visit=city=victorian-ravensgate view=street'
make view VIEW=vicbuildings   # also vicstreets, vicrides, vicpeople, vicwonders, carriages
```

The sketch city is Inkwell, a town drawn as a pencil sketch on paper, in the manner of a hand-drawn
music video (`sketch` in `src/styles.ts`, `src/city-sketch/`). It is a town of drawing and
printing, and everything in it is built from scratch for line: buildings, streets, traffic, goods,
people, the truck and its landmark. Nothing in it is a modern model drawn over.

Three things make the look (`src/sketch.ts`).

1. Ink lines are geometry. A drawer writes its lines into the chunk's `InkBatch` beside its
   fills: edges that run past their corners, hatching on the faces turned from a fixed drawing
   light, window frames, glints and lettering. The lines boil, nudged a little twelve times a
   second, and fade towards the paper with distance. A block beyond `INK_FAR` (`pickBuildings` in
   `src/longday.ts`) is drawn without its lines.
2. Fills are flat paper. They are unlit, and a drawer paints only paper and ink.
3. A pass turns the frame into the drawing. It draws the silhouettes, maps every colour to a
   tone between paper and ink and adds the paper's grain. Light alone keeps its colour: lit
   signals, lamps and windows. After dark the paper turns to slate and the ink to chalk, and the
   town's windows light one by one.

The style's folder holds its parts.

1. The `ink-*.ts` files draw its houses, flats, shops, schools, works and downtown blocks by the period they were
   built in (`docs/histories/inkwell.md`). `sketch-buildings-town.ts` draws its parks, their pavilions, its yards and trees, and holds the pen
   they all share (`skPen`).
2. `sketch-street.ts` draws its street lines, lamps, signals, stop signs and street furniture, and
   `sketch-trades.ts` the emblems over its trades' doors.
3. `sketch-landmark-printing-works.ts` is its landmark, the printing works on
   `CityPlan.worksBlock`: a rotary press running behind glass, drying sheets on lines and a chimney
   smoking in loops (`PrintingWorksFx`).
4. `sketch-vehicles.ts` holds its traffic, from a sedan and the Gazette's van to an ink tanker, a
   lorry of paper rolls and a delivery bicycle. `sketch-truck.ts` builds the truck as the town
   draws it, under the truck's own Ryder livery (`Truck.sketchLines` in `src/truck.ts`).
5. `sketch-sky.ts` draws its skyline round the horizon and its sky: a ringed sun, a crescent moon
   and stars, and clouds drifting low over the horizon.

Its people are drawn for line (`FIG_STYLE.theme` in `src/bodies.ts`), and so is the crew
(`src/character.ts`). Of the other towns' vignettes it keeps only the couple under a streetlight
and the snowman, and it has three of its own: a painter at an easel, a child chalking a picture
and a paperboy (`SKETCH_IN` in `src/vignettes.ts`). Its trades and goods are described in docs/long-day-cities.md, under "The
sketch city's trades".

The drive to or from it morphs over the last 1,100 m before its arrival straight (`SKETCH_FROM` in
`src/country.ts`). The land's colours go to paper and its ink comes in as far as the town has
reached each spot (`skCell` and the other sketch drawers in `src/countryworld.ts`), and its poles,
fences, trees and signs turn into drawn ones. The pass, the paper sky and the movers' tones come in
over the whole stretch. The truck takes on ink as it starts, and swaps to the drawn body once it
already reads as paper and ink (`SK_TRUCK_SWAP`). To look at it:

```bash
make shot RUN='visit=city=sketch-inkwell view=street at=300'
make view VIEW=sketchkit             # its buildings and street pieces; also sketchmovers, sketchtrucks, inkstreet
```

The pop-up city is Storybrook, a town in a child's pop-up book (`popup` in `src/styles.ts`,
`src/city-popup/`, its city file in `src_world/city-popup/storybrook/`). It took the whimsy
town Wumbleton's place on Wumbleton's five roads. The visit planner plans every catalogue city
alike, whatever its style (`src/visits.ts`).

Every block is a panel in the ground folded in half, and it opens as the truck comes. Far from
the truck a block lies folded, one half face down on the other. When the truck comes within
`PB.open` of it, the block fixes its fold on whichever middle line lies more across the truck's
heading, and the half ahead flips forward over the fold in the direction of travel
(`popup-blocks.ts`). Everything on the block unfolds with it by the mechanisms of real pop-ups,
which `popup-cards.ts` lists: row buildings lean in towards the fold, centre pieces are split at
both middle lines and rise across the spine, and tents, arches and V-folds fold as paper does.
Flats pleated like a concertina and towers of tissue honeycomb draw in sideways as well (`PP_SQUEEZE`).
The half lifts slowly, falls open faster and faster and lands with a small bounce, and then the
pieces overshoot upright and settle. Past `PB.close` the block shuts the same way. As a half lifts,
the pieces on it lie flattened on its panel and rise with it. In the last few degrees before a half
shuts, they sink into its panel, since cards collapsed almost flat onto each other would flicker.
Everything on the pavement stands on a pull tab of its own: street trees, street lights, signals
and stop signs (`popup-street.ts`, drawn into the chunk's cards). A tab rises a little before the
block beside it opens and lies down a little before it closes (`PB.tabOpen`, `PB.tabClose`), and a
street tree rises more slowly, so its two crossed cards are seen coming together. A signal's lamps
are paper circles that light by the signal's phase in the card material (`applyCardSignals` in
`src/signallamps.ts`). `test/popupclip.ts` checks that no two pieces of a block pass through each
other at any point of its opening.

Every lot has a building of a type and a period from the town's history (`docs/histories/storybrook.md`).
`tools/storybrooklots.ts` (`make storybrooklots`) names them in the contents file by the page's zones, booms and
protected quarter, a letter a lot (`PT_LOTS` in `popup-town.ts`), and places the centre pieces and the brook. A block
with no names is drawn at random from the children's crooked houses.

A block is packed with buildings (`ppBlock` in `popup-buildings-town.ts`). Its street fronts are
narrow lots built on end to end, with a low hedge in the gap at the middle of each side, where
only something that low clears the fold. The middle of each quarter holds houses on lots of their
own, which fold as the centre pieces do, so they may stand close to the fold lines where a leaning
row building could not. Those houses and the row buildings move differently, so a few brush
through each other early in a fold. That is the price of the density, and the clip test
leaves that pair out.

The fold is worked out on the GPU from a small state. `PpBlocks` in `popup-blocks.ts` steps each
block's state with the clock from the truck's place and heading, on the journey's whole ticks
(`src/longday.ts`), so it saves and replays as the journey's state does, and writes it into a float
texture each frame. As a chunk is built, `PpCards` records for every vertex the piece it belongs
to and how that piece folds, and the card material (`ppCardMaterial`, reading the `PP` uniforms)
folds each vertex from its block's state, so a chunk stays one draw call.

Its look is a kindergarten collage: loud construction paper cut a little wonky, as a six-year-old
cuts it, glued down and drawn on in thick crayon. The style's folder holds its parts.

1. `popup-collage.ts` draws the children's buildings, and its functions, prefixed `kg`, are the kit for the others. A house
   (`kgHouse`) is a paper box on a footprint not quite square, under a prism roof a little too big
   and lopsided, the whole leaning a few degrees, with its door, windows and grass glued on. A
   corner shop is `kgCorner`, and a centre piece such as the clock, the market, the church or the
   school is `kgCentre`. `popup-buildings-town.ts` lays each block's panel and buildings out, and
   `popup-craft.ts` gives every card its dyed cut edge and paper grain. The other periods have files of their own.
   `popup-printed.ts` draws the First Edition's printed card and the mill's cottages, `popup-movers.ts` the shops with
   flaps, tabs and wheels and the fan theatre, `popup-works.ts` the works and the cereal-box houses,
   `popup-engineers.ts` the castles, concertina flats and honeycomb towers, and `popup-brook.ts` the brook and its bridges.
2. `popup-street.ts` draws its streets: a black road with yellow dashes, cream pavements,
   lollipop trees, lolly-stick lamps and signals and red paper stop signs, and no other street
   furniture. Its sky (`KgSky`) has a round paper sun with a crayon face low in a corner of the
   view and clouds round the horizon, and at night a sleeping crescent moon and paper stars.
3. `popup-backdrop.ts` draws its horizon as a tunnel book of four rings of child-cut paper hills,
   lit from behind after dark. It also draws its fog. The town, the sky and the book's rings fade
   with distance into one flat tint of sugar paper, the back rings most. `Atmosphere.collage` in
   `src/atmosphere.ts` sets the fog's tint and pulls it a little closer than other cities' fog. It
   also turns the night sky to dark blue paper, the rain to fat drops of blue paper and the snow to
   balls of cotton wool.
4. `popup-landmark-box-works.ts` is its landmark, the box works on `CityPlan.worksBlock`. Its
   blue paper dock stands in front of a hall on a panel of its own, the largest in town, and in
   its yard a box line turns a reel of board into boxes that ride a belt to a pallet
   (`BoxWorksFx`).
5. `popup-vehicles.ts` holds its traffic, cut from paper: a car, a bus whose concertina fans open
   on the outside of a turn, a paper-boat taxi, a box tricycle, a lantern wagon, a lorry of
   coloured paper and an umbrella cart. The player's truck is the only Ryder truck in town.
6. `popup-figures.ts` cuts its people, dogs and crew as paper dolls: a big round head with a
   crayon face, a body of bright paper and paper strips for limbs, jointed at split pins.

Of the other towns' vignettes it keeps only the couple under a streetlight and the snowman, and
it has eight of its own (`POP_IN` in `src/vignettes.ts`, `popup-vignettes.ts`), from a boy
throwing a paper plane to a birthday party with a pop-up cake. Its trades and goods are described
in docs/long-day-cities.md, under "The pop-up city's trades".

The truck becomes a child's truck of white paper with red trim (`Truck.popupCard` in
`src/truck.ts`, `popup-truck.ts`). Each model is built from its own measurements, so the lamps,
doors, ramp and lift gate sit where they sat on the truck it replaces. Its Ryder livery is drawn
in crayon on the box sides, back doors and cab doors (`ptkCrayonMark`), placed as the truck's own
`LIVERIES` place the printed one. Its glass stays in the card cab's window holes, so the cab is
see-through. Its wheels are black paper circles and its walk ramp is lolly sticks. Each side of a
cargo box is a low wall with a flap above it, and at a stop the flaps fold down outside the walls
as the rear door opens, so the goods stand in an open box. `popup-crayon.ts` draws the crayon line
and the child's capitals that letter the livery and the road's signs. Parked fleets are baked the
same way (`src/fleet.ts`).

The drive to or from it turns the land to collage over the same stretch as the sketch city's, from
`SKETCH_FROM` to `SKETCH_TO` short of the arrival straight (`themeAt` in `src/country.ts`). The
ground and verges go to the town's green paper, fields become panels of loud paper glued on it,
and the road becomes the town's black road with crooked yellow dashes (`popup-road.ts`). Each
roadside tree and utility pole the collage has reached is a lollipop or a lolly stick on a road
tab. It lies flat far ahead, folds up about its foot with a spring as the truck comes within
`PRD.open` of it, and lies down again `PRD.close` behind it. The shader works each card's fold out
from the truck's place on the road (`PRD_AT`), so the tabs keep no state and replay exactly under
scrubbing. The pylons, turbines, farms and fences go, and the welcome sign and distance boards are
a child's paper boards on lolly sticks, hand-lettered in crayon. The outskirts round the town are
the same green paper with paper-panel fields (`ppOutskirtCell` in `src/city-popup/popup-build.ts`). The truck turns
to card once the town's reach passes `PTK_SWAP` (`src/truck.ts`). To look at it:

```bash
make shot RUN='visit=city=popup-storybrook view=street'
make view VIEW=popup                 # a street of folding blocks (tools/view/popup.ts); also popupmechs, popupbox
make view VIEW=popuptrucks           # every truck as card; also popupmovers, popuppeople, popupgoods
```

The fair city is Futura, the world of tomorrow as a World's Fair of about 1964 showed it (`fair` in
`src/styles.ts`, `src/city-fair/`, its city file in `src_world/city-fair/futura/`). It took
Higgle-on-the-Wobble's place on that town's five roads. The style's folder holds its parts.

1. Its streets follow its history (`docs/histories/futura.md`). `src_world/designs/fair/fair.ts` is their drawing kit, and
   `src_world/designs/fair/houses.ts`, `src_world/designs/fair/shops.ts` and `src_world/designs/fair/towers.ts` draw the types. `fair-wheel.ts`
   picks the accents, which deepen with distance from the fairground. `fair-buildings-town.ts` draws the buildings of
   its industry and its parks: low white banded slabs with rounded ends, round
   banded towers under saucer crowns, pylons with a saucer on a tall stalk, houses on pedestals,
   glass-fronted shops under cantilevered roofs and works under rows of small white barrel vaults,
   in white, blue glass, gold and coral, most of them on lawns. Their walls are facade tiles, so the
   ribbon windows light a warm gold after dark. It also draws the town's boomerang lamps and
   lollipop trees, and `fair-street.ts` draws its signals and pavement furniture in white fibreglass
   and chrome.
2. `fair-landmark-fairground.ts` is its landmark, the fairground on `CityPlan.worksBlock`. The truck
   backs into a dock under the Pavilion of Progress, a round glass hall under a white dome, and
   beside it stand a lattice globe under three gold orbits in a pool whose fountains rise and fall,
   and a needle with a saucer 58 m up.
3. `src/monorail.ts` runs a monorail on a white beam round the loop of streets the city file tags
   `monorail`, its trains stopping at stations whose footbridges cross the road.
4. `fair-vehicles.ts` holds its traffic, the fair's concept cars. Each body is one lofted shell
   whose fins, canopy and wheel arches are bends in its sections: a turbine coupe under a glass
   bubble, an open dream car with tall fins, a family sedan under a glass roof, a three-wheeled
   teardrop and the fair's open sightseeing tram, the only one with people aboard. Ryder trucks
   drive among them.
5. `fair-figures.ts` dresses its people in early-1960s clothes: suits and narrow ties, swing skirts
   and shifts, bouffants and hats. A skirt is one flared shape (`Figures.flare` in `src/figure.ts`), and boxes over the lap of someone sitting.
6. `Atmosphere.fairLight` in `src/atmosphere.ts` gives it a bright, high-key day under a clear blue
   sky, and with `fair-searchlights.ts` it makes its night: a deep blue sky with four searchlights
   sweeping it from the fairground's roof, and the fairground's rings, dome and saucer lit in their
   own colours. `fair-searchlights.ts` also poses the globe's fountains.
7. Its backdrop is a far fair city of white blocks and slender towers under saucers (`"fair"` in
   `src/backdrop.ts`).

Of the other towns' vignettes it keeps only the couple under a streetlight and the snowman, and it
has seven of its own (`FAIR_IN` in `src/vignettes.ts`, `fair-vignettes.ts`), from a balloon seller
whose customer lets a balloon slip away to fireworks over the park after dark. Its trades and goods
are described in docs/long-day-cities.md, under "The fair town's trades".

Every truck in and near the town becomes an atomic truck by `atomic`, built as morph targets as the
cartoon is (`makeAtomic` in `src/truck.ts`). The cab rounds into a glass bubble, the hood into a
bullet nose with a gold rocket, and the box's or trailer's sides sweep up into tail fins, each
closed by an end cap with a lamp in it, with skirts over the rear wheels. A flatbed has no fins. An aqua swoop is drawn in
along the Ryder livery, which is otherwise left as it is. The box's back stays square, so the truck
docks and loads the same. Parked fleets are baked the same way (`src/fleet.ts`).

The drive to it turns into the fair over the same stretch as the sketch city's, from `SKETCH_FROM`
to `SKETCH_TO` short of the arrival straight (`themeAt` in `src/country.ts`). The truck turns atomic
by that reach, and so does an oncoming car's chance of being one of the concept cars. The roadside
trees give way one by one to lollipop trees, and the welcome sign is a coral board on a teal pylon
under a gold starburst (`drawTree` and `greenSign` in `src/countryworld.ts`). A truck stop's parked
trucks are atomic when it stands on the half of the road nearer Futura (`halfOf` in
`src/country.ts`), since the reach ends short of every stop on Futura's roads. To look at it:

```bash
make shot RUN='visit=city=fair-futura,hour=12,snow=no view=street'
make view VIEW="fairride cam=row"    # the concept cars (tools/view/models.ts); also fairpeople
make view VIEW=fairgoods             # the town's goods
```

The clay city is Kneadham, a town made of modelling clay (`putty` in `src/styles.ts`, `src/city-putty/`, its city file in
`src_world/city-putty/kneadham/`). It took Foundry Falls' place on that town's five roads, with a street plan of its own. Its history is in
`docs/histories/kneadham.md`, and docs/long-day-cities.md, "Kneadham, the clay town", tells how its models are made and drawn. The
style's folder holds its parts.

1. `putty-build.ts` places the models, and draws the traffic lights, the lamps and the river.
2. `putty-truck.ts` is the truck pressed out of clay with a thumb, and `putty-vehicles.ts` holds the traffic.
3. `putty-figures.ts` is how the people and the crew are dressed.
4. `putty-sky.ts` is the skyline, of rolled hills and thumbed towers under clay clouds.

To look at it:

```bash
make shot RUN='visit=city=putty-kneadham,hour=12,snow=no view=street'
make view VIEW="truck model=reefer clay=1 cam=tail work=1 secs=12 | gate" VIDEO=1   # the lift gate working
make view VIEW="goods town=putty"    # the town's goods
```


`src/vignettes.ts` holds the street vignettes (a dog at a "no dogs" sign, a dog walker towed by a
pack, a wet-paint bench, window washers, a crossing guard, a food truck's queue, snow and night
scenes and the rest), each chosen for its district, hour, weather and season and placed on real
pavement furniture or doors. A themed city's own vignettes are in its folder
(`src/city-<style>/<style>-vignettes.ts`), and the helpers they all share are in
`src/vignettekit.ts`. `src/figure.ts` draws their people, dogs and props (and the crowd's), posed
as `src/bodies.ts` describes them.
A visit's spec can place one (`cast` in `src/visits.ts`): the vignette is set down on its block as
the truck comes within 100 m, stays until its kind is done or the visit ends, and throws where it
does not fit. To watch one in a test render, the `hydrant` scenario in `src/scenarios.ts` casts one:

```bash
make shot RUN='scenario=hydrant view=vignette' VIDEO=1
```

The same `cast` places a person of the crowd's kinds on a block side, walking or waiting at the
kerb, with a script that says at each corner whether they cross or turn (`Crowd.place` in
`src/crowd.ts`). `make run TEST=scenarios ARGS="--sites <city id>"` lists the sides of a city's
blocks with their streets.

It also places a car of the town's traffic on the street into a junction, facing it, with the
turns it takes at that junction and the ones after (`Traffic.castCar` in `src/traffic.ts`). A cast
car told to stand stays where it is placed, holding up whatever comes behind it, the truck
included, until the clowns carry it off. A junction is named by its streets ("38th St & Bryant
Ave") or by its node key (`docs/positions.md`).

`src/chunks.ts` streams the city's blocks round the truck. City chunks that leave the view are
kept, detached, in a cache (up to `CHUNK_CACHE_BYTES` of geometry, `src/longday.ts`) instead of being
disposed, so streets driven again come straight back, and the blocks round the rest of the truck's
route and its next stops are built ahead into that cache in otherwise idle frames. A block is
drawn whole by the chunk that holds its centroid, so wherever a chunk within two of the truck's is
built, the chunks that draw the wide blocks reaching into it (`CityGraph.homesOver`) are built and
kept too: Ravensgate's rock reaches over 370 m from its centroid. In a town with a waterfall, which is
streamed further round the truck (`FALLS_RADIUS` in `src/longday.ts`), that holds within four chunks of
the truck's, and the waterfall's own chunks are kept the same way (`fallsHomes` in `src/falls.ts`). A kept chunk
holds its sign and plate atlas slots, so the cache sheds its oldest chunks when either atlas runs
low. A test render's `memlog=<s>` reports the cache's size and hits.

`src/chunkcull.ts` leaves out of each frame the pieces of a modern city's chunks (a chunk's ground, solid
things, lamps, signs or parked trucks) that stand wholly behind buildings or outside the view, which are about two fifths of the triangles that three.js would send. It
compares each piece's height with the roof lines in front of it, across the view, from the buildings'
walls as `facadeBox` drew them or a kit put them down with `sbHides`. `test/chunkcull.ts` checks that no piece it leaves out would have shown.
In a flat town it also leaves out a chunk's signs, plates and lamps once they are wholly past the haze.
A chunk of a modern town is also built without the undersides that lie on its ground, which no camera is below
(`Batch.build` in `src/geom.ts`). Faces of a street tree's small crown that lie wholly inside
its large one are left out too (`dropInside` there).
A drawer can mark what it has just drawn as fine (`Batch.fineFrom`), and a chunk more than 110 m away is
drawn without those pieces.
A finished chunk and the instanced traffic, horses and people are packed (`packSteps` in `src/geom.ts`): smaller
normals and colours, and shared corners, so the GPU reads about half the bytes for the same picture. A chunk's
packing pauses every few thousand vertices, so no one frame has all of it.
`TrafficView.draw` leaves out the vehicles behind the camera in the same way. A city's own vehicles
(carriages, contraptions) are one draw a kind, or two when some are far off: the vertex shader poses their parts (`applyRigParts` in `src/trafficview.ts`). A city's own vehicle or a Ryder truck in traffic is
drawn by a coarse model once it is so far off that the coarse model's detail is under half a pixel (`coarseSteps`
and `coarseAt` in `src/geom.ts`).

`src/slices.ts` runs work a piece at a time. While the truck is in a city, the next city's street
graph (`CityPlan.prepare`), then its sea and the boats on it, are built a few pieces a frame
(`prepareNextCity` in `src/longday.ts`), so neither the way out of town nor the hand-over to the next
city builds them all in one frame: on a board a frame that long shows as the truck skipping ahead.
The road out of town is built the same way, a few pieces a journey step over the 30 steps after
the way out is planned (`Journey.exitRoadAhead`), and is drawn from then on. A few materials are
kept compiled and warm from the start by specks far under the ground, drawn once and then hidden
(`keepWarm` in `src/geom.ts`), so the first oncoming car, strapped load or town on the sea isn't a
long frame. `test/slices.ts` checks that a graph or road built ahead is the same
as one built at once.

`src_world/art/facade.ts` paints the facade atlas, which `tools/pack.ts` records into the world asset
and `src/facadeart.ts` plays back on the first frame (docs/long-day-cities.md, "The 2D art"): the 16 facade kinds in
`src/facadetiles.ts`, four variants of each (each building gets one), at 128 px a tile, with a
mask saying which pixels take the building's colour, which are glass lit from inside after dark,
and how brightly. Under the tiles the atlas holds the murals that `src/facadetiles.ts` `MURALS`
names, each painted in `src_world/art/mural-<name>.ts` at 512 by 160 px. A painted mural (`mural`
in `src_world/designs/shared/yards.ts`) is one wall quad that shows its painting once across its whole width, so it takes
the light and haze as the wall behind it does, and three gooseneck lamps over it floodlight it after
dark (the facade shader). To look at the atlas, bundle a script that captures a
canvas class with `captureCanvasClass` and writes `paintFacadeAtlas()`'s canvases to PNG.

A test render builds the scene from `tools/run.ts` in place of the board host (`src/main.ts`). It
takes one run spec, which names a scenario or gives the visits, the start, the camera and the log
lines (`tools/run/spec.ts`), and `make shot` renders it:

```bash
make shot RUN='visit=city=metro-midtown,hour=18 at=240' SECS=20
make shot RUN='scenario=mattress-drop camlog' VIDEO=1   # with the TICK, ROAD and J lines in build/shot/log.txt
```

The scrub check renders each line of `scrub.txt` the same way. `make replay` writes the moment it
reproduces as a run spec, and with `SCENARIO=<name>` as an entry for `src/scenarios.ts`.

A scenario can start from a pinned start frame (`StartFrame` in `src/journey.ts`) in place of its
run-up. A frame is the journey's keyframe and its street life at a 10 s boundary of visit 0, and it
carries a moment over intact whatever later changes to the simulation would make of the run-up.
`make capture SCENARIO=<name> RECIPE='...'` pins one into `src/pinned.ts` from a board start line
and moment, or a seed and journey time, and `make capture` recaptures every pinned frame from its
recipe. `test/frames.ts` checks that a journey from a frame plays as its source, and that each
pinned scenario still comes to what it `expect`s.

## Tests

`test/journey.ts` fast-forwards the journey (70 minutes, seed 0 by default) and checks its
invariants: the cargo ledger balances and never exceeds the truck's capacity, seeking forward or
back reproduces the state, the truck never jumps, halts abruptly or gets stuck, country hand-overs
match speed and heading, and it never crosses in front of a train. `make check` runs it, and the
street-life tests: `test/truck.ts` (the truck never drives through a vehicle or anyone on foot,
and never stands in the street for long), `test/junctions.ts` (traffic alone round busy
junctions never overlaps or deadlocks) and `test/crossings.ts` (people cross, and nobody runs
into them), and `test/crewmotion.ts` (the driver never moonwalks or puts their head in a load,
what two carry never goes out through the truck's sides,
and the pallet jack, steered about its middle, never sinks into a floor, slides sideways or goes
through a wall or the truck), and `test/jackplan.ts` (every move the pallet jack's planner makes,
in a bed between loads, out of a doorway beside the truck, is clear, joined end to
end and timed at least as it must be), and `test/trailer.ts` (a tractor-trailer at the kerb pulls up
straight, its swing doors are walked round one leaf at a time clear of the driver, its pallets are handed over with the forklift at the doors and
moved in the trailer on the pallet jack, the driver up in it, and nothing goes through the truck:
the driver's walks round it, their climb up into the trailer and down past its floor and
underride guard, or the forklift's tines and load), and `test/kerbwalks.ts` (at a sample of
every city's kerb stops, or all of a city's named in ARGS, the driver's walks between the truck and the front door never go through a building). To run it with other arguments and see its report:

```bash
make run TEST=journey ARGS="30 '{\"seed\":2}'"
make run TEST=journey ARGS="30 '{}' cargo=kegs"
```

`test/hills.ts` checks Millbrook, the first hill town (docs/long-day-cities.md, "Hill towns"): its ground, its
stops, and everything drawn or moving on it, against the same city flat. Its sweep plays one whole
Millbrook visit with the trucks checked on the ground every frame and the traffic every tenth:

```bash
make run TEST=hills ARGS="sweep 3 tractor"   # journey seed 3, starting in a tractor-trailer
```

`test/falls.ts` checks the waterfall recipe (docs/long-day-cities.md, "Raised rivers and waterfalls"): the
water's heights under every heading, its cost, and the tiles that keep it in the scene. It checks a creek
as well.

`test/overhead.ts` checks how the camera's map holds a deck that hangs over a street
(docs/long-day-cities.md, "Overhead pieces").

`test/sketchcoplanar.ts` checks that no two faces overlap in one plane, which would flicker, in
the sketch city's chunks, its traffic, goods, people and printing works, and every truck in both
its own look and the sketch's. `test/themecargo.ts` checks, for each themed style, that only
its own goods are loaded or delivered in its towns and that its jobs carry them whole. For every one but
the Victorian, it also checks that they move only at the town's own trades and works, and that no
catalogue town has a facility of any other city's.
