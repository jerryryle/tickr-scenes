# Plan: a surrealist city in Grand Central's place

Grand Central becomes a surrealist town where ordinary streets obey the wrong laws, and an ordinary truck delivers to
them. The work starts with prototypes: short clips of single ideas at the board's own 384x128. You choose from those
before any of the city is drafted, and nothing in the catalogue changes until step 3.

This file is a working plan and is not meant to be committed.

## What the city is

Three ideas hold it together. They are my proposal, and the prototypes test them.

1. **The town is deadpan.** Its houses, pavements and people are drawn plainly and take no notice of what is wrong.
   Fizzlebury already has the bent and rubbery town, so here walls are straight and colours are sober, and one thing at a
   time is impossible.
2. **Each painter gives a kind of district.** Magritte gives the houses: quiet streets, bowler hats, doors onto sky.
   Escher gives downtown: stairs, arcades and towers that cannot be built. Dalí gives the works and the edge of town: a
   bare plain, long shadows, soft and propped-up things.
3. **The truck and its driver are normal, and nothing round them is.** Every Ryder truck looks and drives as it does in
   any other city, and so do the other trucks in traffic. The road it drives on and the deliveries it makes may break any
   law. The driver does the job without noticing, which is the joke. Some stretches of road and some stops stay ordinary, so that
   the strange ones surprise.

The town borrows motifs and ways of thinking, and its things may look like well-known paintings: you said on 2026-12-30 that this is
fine. Its signs still name none of the artists.

## A town with wasteland inside it

The town is a set of dense islands with long stretches of desolation between them, and the picture hides or shows the
distance. The plain is Dalí's country, with a low sun, long shadows and very few things in it, each far from the next.

1. **The map tells the truth.** The street plan really has the empty stretches, some hundreds of metres long, with
   plain road across them. The truck drives them at its usual speed, so routes, traffic and stops need no special case.
2. **The drawing closes the gaps.** While the truck is inside an island, its neighbours are drawn close against it, and the
   town looks unbroken. At the edge, the town is compressed to the left and right of the camera, as if by a lens, until it has
   disappeared behind it in about a second, and the plain opens ahead. On the far side the town bends in towards the camera from the horizon.
3. **One function moves everything.** It turns each point's true distance into a drawn one, in the vertex shader, as the bent
   streets already do. Three things need care: chunks must be streamed from further away, traffic and people must shrink or hide
   with their streets, and anything that asks where a building is must use the same function as the drawing.
4. **It needs its own street plan.** This replaces the idea in step 3 of keeping Grand Central's 532 blocks as they stand. Some of
   those blocks can still be used for the islands.

## How impossible things can be drawn

Eight techniques cover nearly every idea below. None needs a second render of the city, which would double the draw calls.

1. **Eye scaling.** Scaling a part of a model towards or away from the camera's eye leaves its image unchanged and moves
   its depth. A figure can therefore join on screen where it does not join in space. A short vertex shader does this each
   frame, so the figure can hold while the camera moves. How far the camera can move before it looks wrong is the main
   unknown, and prototype 5 answers it.
2. **Bending the far city.** A vertex shader leaves the ground near the truck alone and curls what is further away. It
   changes the drawing only. Buildings, traffic, people, culling and fog must all follow the same curve, which makes it
   the riskiest technique here.
3. **Windows onto elsewhere.** `src/facade.ts` already draws a separate room behind each window in the shader. The same
   method can put sky, sea or an endless corridor behind a door or inside a cut-out shape.
4. **Regions with other rules.** `src/cutaway.ts` already tests each pixel's ray against a box round the truck. The same
   test against a picture frame can light what is seen through the frame as day while the street round it is night.
5. **Plain geometry.** Floating rocks, people standing on walls, giant objects and shadows that disagree with what casts
   them are ordinary models. The scene has no shadow maps, so every shadow is drawn anyway.
6. **City movers.** `src/citymovers.ts` draws large moving things in one or two draw calls, posed as a function of time.
7. **A flat drive drawn bent.** The journey keeps its flat map, so routes, traffic and junctions work as they do now, and only
   the drawing tilts, folds or turns over. Sloping every point by its distance along the street makes the road climb while
   the houses stay upright. Folding the map at a line takes the truck up a wall. This is technique 2 brought under the
   truck, so it shares that technique's risk.
8. **Impossible chores.** A stop is a timed plan of chores (`src/chores.ts`), and Overpost already adds flying jacks, cranes
   and robots to it. The driver is also out of sight for a moment inside every doorway, where one place can be swapped for another.

## Step 1: explore and prototype

This step ends with a set of clips and your choices. Each prototype is a throwaway subject in the viewer (`make view`) or a
short drive on a scratch copy of a few blocks. A normal truck is in every one, for scale and contrast. Several subagents
build them in parallel, and you get clips as they are finished.

### Round 1: single ideas

Each idea is tried as a clip by day, and by night where the light matters.

**Laws of the whole town.** One or two of these would become the city's signature.

1. **Night street, day sky.** The streets are dark with lamps and windows lit, under a bright noon sky with small clouds.
2. **The street that rolls up.** The road ahead curves up until the far blocks stand on end and hang overhead.
3. **The town above.** A second, simpler town hangs upside down in the haze, with its own lights and slow traffic.
4. **Shadows that disagree.** A lamp post casts a tree's shadow, and one street's shadows all point towards the sun.

**Impossible structures.**

5. **The endless stair.** Hooded walkers climb four flights round a rooftop and never get higher.
6. **The impossible gateway.** Three beams over the road meet at right angles that cannot all be right.
7. **The mill that feeds itself.** Water runs down a zigzag channel and falls from its top onto the wheel at its start.
8. **The house of three gravities.** An open-fronted hall has stairs on every surface and people walking on floors, walls
   and ceiling.
9. **Doors onto elsewhere.** A door standing alone on a lawn opens onto sea, and a narrow house has a vast hall inside.
10. **The painted street.** A canvas on an easel shows exactly the street behind it, but in daylight, as the truck drives
    past behind.
11. **Paving that takes off.** Interlocked paving tiles turn into birds along the street and lift away.

**Soft, giant and floating things.**

12. **Soft clocks and a propped façade.** Clocks hang over ledges and branches, and one sagging wall rests on crutches.
13. **Animals on stilts.** Elephants on immensely long, thin legs step over the traffic, carrying small buildings.
14. **The building of spheres.** A corner tower separates into floating balls and blocks that still make its shape.
15. **The face in the street.** Houses, trees and an arch read as a face from one approach and as a street from the next.
16. **The hanging men.** Men in bowler hats and overcoats float at even spacing between the roofs, rising and sinking.
17. **The rock with a town on it.** A boulder the size of a block floats over a park, with its shadow beneath.
18. **Giant ordinary things.** A green apple fills a shop, and a comb and a wine glass stand among the houses.
19. **Shapes cut out of the day.** Birds and passers-by are holes filled with blue sky and cloud.
20. **The train from the fireplace.** A locomotive comes out of a huge hearth in a wall, which keeps a trace of Grand Central.

**The road.** The truck drives through each of these.

21. **The block that only climbs.** The truck goes uphill along four streets in turn and arrives at the corner it left.
22. **The street that goes up the wall.** The road folds up the front of a building, and the truck drives on up it with the
    old street standing on end behind. Down is wherever its wheels are.
23. **The frame across the road.** The truck drives through a giant picture frame out of night into noon, or out of
    autumn into snow. The half of the truck that is through is already lit by the other side.
24. **The carpet road.** Two men in bowler hats unroll the street just ahead of the truck, and two more roll it up behind
    it. Beneath is sand, or sky.
25. **The road of water.** The street is a strip of calm sea between its kerbs. The truck leaves a wake, and its reflection
    is of another town.
26. **The road over the table's edge.** A street hangs limp over the edge of an enormous table and carries on along the floor, with
    crutches under its worst sag.
27. **The model of the town.** The truck passes a model of the street on a stand, with a tiny truck passing a tinier model. The camera
    goes down into it and carries on.

**Deliveries.** Each is one stop with the usual truck, driver and boxes.

28. **The delivery that goes round.** The driver carries a box in at the front door and walks out of the back of the truck
    with it, again and again, until one trip is different.
29. **The truck that holds a sky.** The rear door rolls up on open sky, a long corridor or a beach. The driver steps in and comes
    back with a box.
30. **The door up the wall.** The front door is on the third floor. The driver wheels the hand truck straight up the wall
    to it, standing out sideways.
31. **The load that was only far away.** The driver reaches out to a water tower on the skyline, picks it up between two hands at the
    size it looks, and puts it in the truck. Eye scaling does this exactly.
32. **The shadow that does the work.** The driver stands signing the form while the driver's shadow carries the boxes in.
33. **The house of drawers.** A drawer slides out of the building's front, takes the parcel and shuts. A cupboard door lower down hands
    out the receipt.
34. **Weightless goods.** Crates float out of the truck on strings like balloons, and the driver tows them to the door
    and ducks them under it.
35. **The box that is bigger inside.** A shoebox is opened on the pavement, and a grand piano is lifted out of it.

**People and small scenes.** One clip shows the townspeople in a row, and a second shows six of these scenes.

36. **The townspeople** include bowler-hatted men, people under draped cloth, a woman with a drawer in her coat, and a man
    whose hat floats above no head.
37. **The scenes** include a man whose umbrella rains on the inside, a gardener clipping a cloud, a walker whose
    reflection goes the other way, ants carrying off a shop sign, a man carrying his own front door and opening it to go
    through, and two people playing chess on a wall as though it were the floor.

**The first batch** is twelve ideas that test the most with the least: 1, 2, 5, 8, 13, 16, 21, 22, 23, 28, 30 and 31. They cover
every risky technique and all three painters. You can redirect me after it, and the rest follow in the order you prefer.

**Chosen so far:** 2, 5, 8, 13, 16, 22, 28, 30 and 31. The favourites are 2, the street that rolls up, 13, the animals
on stilts, and 31, the load that was only far away. **Dropped:** 21, the block that only climbs.

**Added after the first clips:**

38. **The town through a lens.** The truck leaves a dense street, and in about a second the town is compressed optically, as if
    a great lens had passed over it. The town is compressed to the right and left of the camera and bends backwards behind it until it
    disappears, and only a bare plain with a thin road is left. The buildings do not pull back from the road, and nothing
    passes overhead. To come back, they bend in towards the camera from the horizon. Three versions were turned down: a
    miniature town left on the horizon ahead, buildings pulled away from the road, and a street that curled up and over. Rigid,
    elastic and folding movements were also tried and turned down. **The chosen movement** squeezes the houses into tall, thin
    slices while the rows curve outwards and round behind the camera, with more squeeze than curve. It leaves in 0.9 seconds
    and returns in 1.26 seconds, and the plain is open for about 12 seconds in between. As the town leaves, each elephant is
    uncovered at full size and solid from behind the end of the row, and the houses keep their height. As the town
    returns, the elephants swing to the left and right at full size and round behind the camera, just ahead of the arriving
    rows. Their circle is wider than the town's, about 74 m from the camera, because on the town's own curve only their legs
    would show. **The prototype's movement is approved**, as it stands at commit `8dc8e465` on `claude/funny-cray-l0ael8`
    (the `sweep-*` clips). The real houses need windows and doors on the end walls that face the camera during the return,
    which are blank in the prototype.
39. **The driver takes the sun.** On the plain, the driver lifts the low sun off the horizon at the size it looks and shuts it in
    the truck. The light and the shadows change rapidly as the sun is picked up and follow its motion in the driver's hands.
    Dusk falls, and light leaks out round the door. The light round the
    door grows with the shutter as it closes. It could be delivered at a later stop and hung up again. **The prototype's look is approved**, as it
    stands at commit `c36a1e5d` on `claude/eager-sagan-9ztkyx`.

40. **Buildings that move wrongly.** You suggested buildings that do not move correctly as the camera passes them. Some candidates are a
    building in reverse perspective that swings to follow the viewer, one that always faces the camera, one that stays the same size as it is
    approached, and a house that keeps pace with the truck. Each stands between ordinary houses, because the fault shows only against
    neighbours that move correctly. Nine buildings of eight kinds are built. True inside-out perspective was tried and dropped, because it was either unnoticeable or looked like a bug.
41. **Strange geometry that looks right at first.** Eight ideas replace the weaker buildings of idea 40. **You like all eight concepts.** They
    are the arch that is longer inside, the house that turns through itself, the bridge that joins only from here, the house
    with too many sides, the house that lies in the road, the house in pieces, the street that is inside out and the square of
    the wrong sizes. You asked for two changes. The house with too many sides must stand still, and the block round it should make the
    truck go round several times before it can continue. The house in pieces must not join up again: the truck passes
    through it and it stays behind.
    **The house in pieces is approved** as rebuilt: every piece and its shadow stays in one place throughout, the camera stands still
    until the truck nears the door, and only the camera's sideways arc shows the gaps.
    **The street that is inside out is dropped**, which leaves seven. Its camera move looked forced, and the ends of its rows slid across
    the houses beside them.
    **The other six are approved too**, with two changes. The street round the house with too many sides becomes a circle, like the one round
    the house that turns through itself. The house that turns through itself stalls as it begins to turn, and it should move fluidly.
    All seven go into the continuous drive in place of the ordinary moving houses.
    At the house with too many sides the truck drives fluidly round the circle a few times at a steady speed. At first there is no way out,
    and after a few laps a street is simply there. The truck never approaches a closed terrace or a narrow gap.
    **The house with too many sides is approved** as rebuilt on the circular street.
42. **What the camera sees is true.** You like the concept of the bridge that joins only from here, and want the camera's view to affect
    the journey more often in this city. The rule is that whatever lines up in the picture is joined in fact, and the truck can use it.
    You asked for all six ideas below to be built as prototypes.
    1. **The short cut.** The end of a near street lines up with a street many blocks away, and the truck drives from one to the other.
    2. **Out of sight, not there.** Something blocks the road until a chimney or a tree passes in front of it, and then it is gone.
    3. **The delivery across town.** The driver hands a parcel to somebody on a far balcony at the moment their hands meet in the picture.
    4. **The arch that is big enough from here.** An arch is far too small for the truck until the camera sinks and it looks large.
    5. **The street on the wall.** A street painted on the end of a house becomes a real one when it lines up with the road.
    6. **The shadow that carries.** The shadow of a railing lines up across a gap, and the truck crosses on it.

Each clip comes with a note of what it needs: its triangles, draw calls and new shader programs, and how well it reads at
384x128. An idea that fails is shown too, with the reason.

### Round 2: the chosen ideas together

Your choices from round 1 are built into one test block for each district, with houses, trees, street furniture and
people in the same style. You see each block by day and by night, and the palette and materials are settled here. Choices
with options are shown side by side from the same camera, as the repo's rule on look decisions asks.

**The first test block's look is approved as the direction for the houses**, with a request for many more surreal effects,
happenings and buildings throughout the town. It is a street of Magritte's houses: two blocks of terraces with a
crossing between them (`svblock` in `tools/view/svblock.ts`, uncommitted). It proposes one rule of colour for the whole town: walls, roofs, clothes and
trees keep to sober colours, and sky blue, cloud white and apple green belong only to impossible things. It has four impossible houses
(a door open on noon sky, windows that show noon sky, a gap in the shape of a house, and a shop filled by an apple), trees
that are each one enormous leaf, a door standing alone, the endless stair (idea 5) on a low hall, and from ideas 36 and 37 the floating hat,
the couple with covered heads, a man who is a hole into the sky, the gardener of the cloud, the umbrella that rains inside and the man
who carries his front door. The stair needs a low building, because it reads only from above.

**The next blocks are dense with impossible things.** The town should have lots of them, so each stretch of about 15 m offers at least one,
and the sober drawing keeps them legible. The houses' block gets a second helping, and two new blocks follow: Escher's downtown
(`svdown`), and Dalí's works running out onto the plain (`svwork`).

**The three blocks are joined in one continuous drive, `svdrive`, and committed with its faults fixed (`9b062be1` and `176726f8`, 2026-12-30).** It runs 161.5 s through the houses, downtown and the works, with the approved lens passages, five wrongly moving buildings, one ordinary delivery and the taking of the sun. (The clock tower now turns its face to the truck and bows, since the tower that slid behind the houses read as a rendering fault.) Its peak is 224,835 triangles and 100 draw calls, counted on every frame. It has not been timed on a board, which is the one part of step 1 still to do. The subjects are `svblock` (the houses, about
14 more impossible things), `svdown` (eleven impossible offices, four landmarks and twelve happenings) and `svwork` (sagging works, then
260 m of plain with elephants). They draw 54 to 57 draw calls and 87,000 to 111,000 triangles in the frames counted. None has been timed on
a board. The wrongly moving buildings (idea 40) are a row of their own, `svpara`. The five I would keep are the house that never
grows, the arch whose view runs away, the three houses that turn to face you, the near-far clock tower and the house that keeps pace. They
cannot take deliveries, because their doors move. **You found the row too ordinary (2026-12-30)** and asked for stranger geometry, which
looks right at first and then moves very strangely as the camera moves, with close attention to the camera work. Eight ideas are being prototyped for
that: the house in pieces, the house that lies in the road, the street that is inside out, the square of the wrong sizes, the house with too many
sides, the arch that is longer inside, the house that turns through itself, and the bridge that joins only from here.

### Round 3: a drive and a delivery

The truck drives through a few joined test blocks with the real follow camera and makes two stops, one ordinary and one
impossible. At least one stretch of road breaks a law. This shows whether the impossible figures hold from a moving camera, and whether each strange thing still reads when there are many.

The chosen effects are also timed on a board at this point. The Mac hides the GPU's cost, and two ideas carry a risk there:
bending the city adds vertex work to everything, and prototype 1 runs the costly lamp light all day. I will ask before
using a board.

**The step is done when** you have chosen the town's laws, its landmarks, its people and its palette from what you have
seen, and each chosen effect fits the budget.

## Step 2: write the town's history

**A full draft waits for your judgement (2026-12-30)**: `docs/histories/otherwise.md`. Its one cause is a survey that put down each thing at the
size it looked. You chose the name Otherwise. Grand Central's own
history stays until step 3 takes the city out of the catalogue, and the index in `docs/long-day-histories.md` changes then as well.

The history comes before the drafting because it decides where everything goes. It has the full laws, zones and building
types that every city has, and its reasons are dream logic followed strictly, for example a building code that sets how
far a stair may climb before it must arrive where it began. It replaces `docs/histories/grand-central.md`. The town's name is chosen here as well, from a
short list I will bring you.

## Step 3: put the town in the world

1. **Street plan.** The plan is drafted new, as dense islands with wasteland between them ("A town with wasteland inside
   it"). `make restyle` can still draft the islands from parts of Grand Central's plan. Each island keeps a regular grid,
   since a strange thing shows best against order. The gates stay where the five roads meet the town.
2. **Style and theme.** A new style, `surreal`, gets its own theme, trades and goods. Its trucks have no special look, so they stay normal.
3. **Freeway and elevated line.** I recommend removing the freeway, since a plain road in gives the town a clear edge. The
   elevated line stays if prototype 20 is chosen.
4. **Roads.** Its five roads (r2, r24, r43, r53 and r68) are drafted again for the new neighbour, with new signs. The strangeness
   can begin a little before the gate.
5. **What leans on Grand Central.** The `mattress-drop` and `mattress-drop-dusk` scenarios and several tests (`carcast`, `passing`, `personcast`, `rows`)
   use the old city and move to another one. Its dressing, look, art panel, `tools/streetclocks.ts` and railway buildings
   are deleted once nothing uses them.

## Step 4: build the town

Subagents work in parallel in their own worktrees, each with its own files. I merge their work and render the whole town. You
get a status with something to look at least every ten minutes.

1. **Buildings** are the houses, shops, offices, works and public buildings of the history.
2. **Landmarks** are the impossible structures and the large movers, placed far apart so that each has room.
3. **Ground and planting** cover paving, parks, trees, street furniture, lamps, the plain at the town's edge and the skyline.
4. **People, animals and scenes** cover the crowd's dress and the street scenes.
5. **Roads and deliveries** are the stretches of street that break a law, and the impossible kinds of stop. The city file
   says where each happens, and a visit's spec can ask for each, so any of them can be rendered and tested.
6. **Trades and goods** are what the shops are called and what the truck carries, such as crates of clouds or bottled
   shadows, all in ordinary boxes that the crew can lift.
7. **Sky and light** are the town's laws from round 1, and how they fade in and out on the road.

## Step 5: camera, tuning and review

1. **Camera.** An impossible figure may earn a shot of its own as the truck reaches it, as roadside attractions do. No cut
   is made on a timer.
2. **Density.** I judge the town from drives. It should be full of strange things, and one is moved or removed only where it
   hides another.
3. **Speed.** A frame in town stays within 250,000 triangles and 200 draw calls (`tools/framelimits.ts`), and new shader programs are
   compiled on the road in.
4. **Review.** You get drives by day and by night, deliveries, and a clip of each landmark and scene.

## Step 6: finish

The docs are updated (`README.md`, `long-day-cities.md` and the histories), the full checks run, and one pull request
replaces Grand Central. Publishing waits for you.

## What could go wrong

1. **An impossible figure may break as the camera moves.** The fallbacks are to turn the figure slowly towards the camera,
   or to film it from a fixed spot as the truck passes.
2. **Bending the whole city may cost too much or touch too much code.** The fallback is the town above (prototype 3), which
   gives a similar shock from one simple mesh.
3. **Fine ideas may vanish at 128 pixels high.** Double images and tilings are the most exposed. Round 1 is rendered at the
   board's size for this reason.
4. **A bent road may confuse the camera or hide the truck.** The follow camera, the culling of hidden blocks and the
   cutaway round the truck all assume an upright world. The fallback is to bend the road only on chosen streets, with a
   camera made for each.
5. **An impossible delivery may be read as a bug.** Each one needs one clear shot in which the trick is plain. One that is not
   understood in its clip is dropped.
6. **The town may look like Fizzlebury or Overpost.** Round 2 shows the test blocks beside both.

### The arch that is big enough from here: the ending chosen

The user chose the ending in which the truck stays small (`svyfeet`, on the branch `claude/arch-among-feet`), out of
five that were rendered. Two changes were asked for. The truck goes through everyone's legs, and it travels much
further down the full-size street full of people before a little arch leads it back to a town of its own size.
The ginger cat from the giant-street ending (`svytiny`) is kept, and a dog strains at its leash to chase the truck.

Earlier endings were turned down because the truck was seen to grow, because the reveal was not dramatic enough, or
because the truck drove in circles.

### The long street: the user's view of the first version

The user finds the ten people who stand astride the truck's path ridiculous and forced. The truck goes between
the legs of one or two people at most, and only where the timing works out by itself. Nobody ever poses as a
bridge. The other faults are to be fixed: the dog's owner leaves the picture before the dog does, the flowers
hide the truck, and the street is empty from 29 to 33 s. The cat, the dog, the vehicles and the street's length
stay.

### The arch in the drive

The drive (`svdrive`) now begins with the arch, and lasts 205 s. `tools/view/svdarch.ts` joins the two: the little arch
opens into the houses' street at x = -60, where the drive used to begin. Nobody poses for the truck, and it goes between
nobody's feet. The heaviest moment is 241,394 triangles and 106 draws at 37 s, with both streets in the scene. It has not
been timed on a board.
