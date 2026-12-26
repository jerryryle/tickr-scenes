# How Long Day's cities grew

Each city here has an invented history: who founded it, what burned, who decided what, what its laws allowed and when money came in.
The history decides what stands on every lot, so two neighbours differ, or match, for a reason. Each city's page in `docs/histories/`
says why its zones lie where they do, why each building law says what it says, and why what breaks the rules still stands.

The rules that carry the histories out are `TOWNS` in `tools/streettowns.ts`, which holds every number, and "Streets with a history" in
`docs/long-day-cities.md` explains how the streets are built from them. A new city gets its history here first, and its rules follow it.
The counts are of the buildings in the city files, and a change to a city's rules changes them. What a history calls for and the streets
do not show yet is listed in `docs/long-day-city-changes.md`.

## What holds in every city

1. **A law binds new work only.** What stood on the day it passed keeps its height, walls, roof and colours. A building goes when its
   owner sells to a builder in a boom, or in a fire.
2. **An unsafe building is repaired in its own design.** It is not rebuilt in the manner of the day.
3. **Exceptions survive.** An old district looks different because it was allowed to stay as it was. A quarter's `spare` in
   `tools/streettowns.ts` is the share of each boom that still reaches it.

## What the cities share

A lot passes through the same steps in every city.

1. **Platting.** A landowner cuts a tract of several blocks into lots. The oldest tracts are nearest downtown and have the
   narrowest lots.
2. **First buildings.** Most lots are built on one at a time by different builders. A whole front put up by one builder as a matching
   row is rare.
3. **Booms.** Each boom replaces some of the buildings, and a project may buy the lots next to it. The lots nobody bought keep what
   they had.
4. **Zoning.** Every front has one of five zones: houses, flats, shops, back streets or downtown. The zone sets what may be
   built there and how high in a given year.
5. **Owners.** Since then owners have added floors, awnings and new fronts, more often on older buildings.

## The cities

1. [Bayview](histories/bayview.md). Bayview is a low, painted seaside town that burned in the middle and boomed in the 1920s.
2. [Ironworks](histories/ironworks.md). Ironworks is a brick mill town that has built little since its mills stopped growing.
3. [Midtown](histories/midtown.md). Midtown is a dense city of narrow lots, whose towers follow two zoning laws and stand beside old buildings whose owners never sold.
4. [Metropolis Heights](histories/metropolis-heights.md). Metropolis Heights is an uptown district that the towers never reached, because its residents capped its height in 1924.
5. [Grand Central](histories/grand-central.md). Grand Central is a town that four railways built, each round a terminus of its own, before they joined in one station.
6. [Empire Point](histories/empire-point.md). Empire Point is a brickmakers' town that held a fair of electric light and has competed over lit crowns ever since.
7. [New Harbor City](histories/new-harbor-city.md). New Harbor City is a fishing village that lost its harbour to silt, dug another, and later made its builders pay for land in leaves.
8. [Palm Vista](histories/palm-vista.md). Palm Vista is a date-growers' halt in the desert that film people turned into a resort, and a law about low roofs made its owners compete in the shapes of them.
9. [Saguaro Springs](histories/saguaro-springs.md). Saguaro Springs is a mud-brick village round hot springs, and a law about earth walls has kept most of its later building in the same few colours.
10. [Sun Mesa](histories/sun-mesa.md). Sun Mesa is a railway siding that became a highway town, and a rule about being known from the road made its owners compete in the shapes of their buildings.
11. [Red Rock](histories/red-rock.md). Red Rock is a quarry town that became the gate of a canyon park, and a law about its skyline taught its builders to work in ledges, as the rock does.
12. [Dry Gulch](histories/dry-gulch.md). Dry Gulch is a silver town that went from boards to brick in one good decade, and it has patched itself with sheet iron ever since.
13. [Brickport](histories/brickport.md). Brickport is a brickyards' town on a river gorge. Its yards each dug a clay of another colour, so everything is brick and few walls match.
14. [Foundry Falls](histories/foundry-falls.md). Foundry Falls is a foundry city whose roofs and windows are shaped to catch daylight, because a moulder has to see the sand.
15. [Millbrook](histories/millbrook.md). Millbrook is a New England cotton town on a terraced hill, built of clapboard, granite and slate, where no new roof may stand above the mill bell.
16. [Steelton](histories/steelton.md). Steelton is a company town that builds with what it makes: enamelled panels, rusting plate and bare frames.
17. [Fogcrest](histories/fogcrest.md). Fogcrest is a redwood port that paints its houses so that they can be found in the fog.
18. [Golden Hollow](histories/golden-hollow.md). Golden Hollow is a wine town that builds with fieldstone, barrels, tanks and shade.
19. [Twin Peaks Bay](histories/twin-peaks-bay.md). Twin Peaks Bay is a port that climbed two peaks by cable and painted itself with what the ships left over.
20. [Seacliff](histories/seacliff.md). Seacliff is a whitewashed fishing town on a headland, built under its lighthouse in lime, stone and sea glass.
21. [Cedar Junction](histories/cedar-junction.md). Cedar Junction is a timber town where two railways crossed between two hills, and its height is set by what a fire lookout has to see.
22. [Elm Grove](histories/elm-grove.md). Elm Grove is a college town of red brick, pale stone and slate, kept below the crowns of its elms by a promise written into its deeds.
23. [Gray Haven](histories/gray-haven.md). Gray Haven is a fishing port on sand and clay that left its boards to go silver after a gale, except in the one quarter the gale spared.
24. [Pleasantville](histories/pleasantville.md). Pleasantville is a farm town laid out again for the car in 1946, and a yearly contest for the boldest roof shaped what came after.
25. [Maple Falls](histories/maple-falls.md). Maple Falls is a mill town that became a mountain resort, and its heights are set by the view of its waterfall.
26. [Willow Creek](histories/willow-creek.md). Willow Creek is a mill town on a creek, painted in pale colours under weeping willows, whose heights and fronts were set by a rule that was passed to save the trees.
27. [Rainier Bay](histories/rainier-bay.md). Rainier Bay is a salmon port of painted houses and cherry trees, kept low by a law that gives every second-floor window a view of one white mountain.
28. [Puget Point](histories/puget-point.md). Puget Point is a timber port that stopped cutting its forest in 1897 and has built among the firs ever since, in bare wood under roofs of moss.
29. [North Harbor](histories/north-harbor.md). North Harbor is a flat container port built from what the port throws away, where every building has one strong colour and only the oldest quarter kept its tar and lime.
30. [Ferryport](histories/ferryport.md). Ferryport is a ferry town on harbour hills that steps its roofs down for two leading lights, and keeps red walls for the one quarter that gave the lower light its ground.
31. [Ravensgate](histories/ravensgate.md). Ravensgate is a castle town on a crag, whose guns kept the ground below empty until the Victorians built their downtown on it.
32. [Futura](histories/futura.md). Futura is a World's Fair on a field of ash that nobody took down, built light enough not to sink.
33. [Inkwell](histories/inkwell.md). Inkwell is a graphite-mining town where every building is drawn first and then built as it was drawn, mistakes included.
34. [Storybrook](histories/storybrook.md). Storybrook is a papermakers' town that folds flat, cut out again by its schoolchildren after a flood.
35. [Fizzlebury](histories/fizzlebury.md). Fizzlebury is a queue that turned into a town, behind an enormous striped animal asleep in the road.
