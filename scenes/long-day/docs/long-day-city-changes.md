# Changes the histories ask of finished cities

This page lists what a city's history (its page in `docs/histories/`) calls for and its streets do not show yet. Nothing here is
built. An entry leaves the page when its change is made or turned down.

Three principles decide what belongs here.

1. **Exceptions survive.** A city has districts that look different because they were allowed to stay as they were.
2. **A law binds new work only.** What stood on the day it passed keeps its height, walls, roof and colours.
3. **An unsafe building is repaired in its own design.** It is not rebuilt in the manner of the day.

## Every finished city

1. **Repairs that can be seen.** No building shows the repair that a safety law asked of it, such as tie plates on old brick or braces
   behind old glass. A building's later changes (`done` in `src/streetbuild.ts`) are an added storey, a new front, a garage, an awning,
   bricked windows, solar panels and a deck.
2. **Fewer new fronts in old streets.** An owner may give a shop a new front (`reface`) in any quarter, a protected one included.

## Cities with no special quarter

These cities have no `quarter` in `tools/streettowns.ts`, so no old district stands out in them: Bayview, Ironworks, Midtown, Foundry
Falls, Steelton, Fogcrest, Golden Hollow and Twin Peaks Bay. Each needs a place for one, the rule it breaks, and the people who kept it.

## Cities whose quarter is not protected

These cities have a quarter with buildings of its own, and each boom still rebuilds it as heavily as the streets round it: Brickport,
Millbrook, Metropolis Heights, Grand Central, Empire Point, New Harbor City, Palm Vista, Saguaro Springs, Sun Mesa, Red Rock and Dry
Gulch. The field `spare` of a quarter is the share of each boom that still reaches it, and only Seacliff's Old Harbour, Cedar Junction's Old Junction, Elm Grove's Seminary Yard, Gray Haven's Lee, Pleasantville's Old Depot, Maple Falls' Old Race, Willow Creek's Millrace, Rainier Bay's Slips, Puget Point's Clearing, North Harbor's Hythe and Ferryport's Pilots' Landing set it. A quarter
that is a later development, such as Grand Central's Terminal City or Sun Mesa's Strip, may need no protection.

## City by city

### Bayview

1. The history expects an old district that the fire did not reach, with its boards and false fronts kept. It would lie
   in the south-western downtown and the streets next to it, near the shore, and would break the masonry code if that
   were carried to every downtown. The streets show old board buildings thinly spread over the town. The change would be
   a `quarter` for `coastal-bayview` in `tools/streettowns.ts` with a mix of `falsefront`, `italianate` and `queenanne`,
   and a `spare` that lowers its share of rebuilding.
2. The masonry code covers only the burned ground in the north-west. A town would probably carry it to all its
   downtowns. The change would be in `matOf` in `tools/streethistory.ts`, which reads only `fire`.
3. No `setback` or `courtapts` stands in Bayview, although both were drawn for it and its history allows them. The
   change would be larger weights in `mix`, or wider lots downtown.

### Ironworks

1. The history expects a protected district of iron fronts. It would lie round one of the first main streets, such as in
   the north-western downtown, and would break the rule of 1914 on cast iron. The 225 fronts stand spread over all four
   downtowns today. The change would be a `quarter` with `ironfront` and a low share of rebuilding.
2. The repairs to old brick houses would show as iron tie plates on their side walls. No drawing has them. The change
   would be a new entry in the `done` list of `brickrow`, `companyrow` and `twoflat`.
3. No wooden or brick house shows a prop, boarded window or other sign of the clearance years. The gaps are plain yards
   and car parks.

### Midtown

1. The history expects a protected district of brownstones, on the side streets in the middle of town, and a theatre
   district with a border. The playhouses stand wherever the trades put them today. The change would be a `quarter` for
   each, or one of them if a town can have only one.
2. No `pencil` tower stands, although the type is in the city's own set and the present account speaks of very thin tall
   towers. The change would be a larger weight in `mix`, or a lower least number of storeys.
3. About one `tenement` in four has no fire escape on its front, and the account puts it at the back, where nothing is
   drawn. The change would be `mrTenement` in `src/streetrows.ts`, which could give every tenement one.

### Metropolis Heights

1. The history says that the brownstone streets are protected, and only the low share of rebuilding shows it. The
   protected streets have no border. The change would be a `quarter` with `spare`, or a sign or lamp of their own in the
   dressing.
2. The 1924 limit of six storeys for flats and back streets rests on water pressure. The roofs' water tanks fit the
   buildings over that height. The tanks are hung on other roofs as well, and could be kept to those of more than six
   storeys (`tools/streetsigns.ts`).

### Grand Central

1. The history expects one old terminus to survive in each downtown, or its site to show. Only the grand station is
   drawn. The change would be a landmark of a small train shed in one or two downtowns.
2. No `freighthouse` row is left beside the works: one building stands in the whole town. The type needs a front of 12
   to 30 m, and the change would be wider lots on the streets beside the works.
3. No `ziggurat`, `postmodern` or `greenglass` stands, although the mix has them.

### Empire Point

1. The town was founded at a ferry landing, and it has no water. The change would be a `sea` side in its city file, or a
   drawn landing in the backdrop. Without either, the account could say that the river was filled in.
2. The history expects a protected quarter of the Dutch brickmakers' stepped gables. It would lie in the middle of town
   among the houses, and would break the Crest Law only in its materials. The 402 gables are spread over the town today.
   The change would be a second `quarter` with `stepgable` and `clayshop`.
3. The Crest Law's colours are ivory, charcoal and jade, and the palette of new brick also has buff and rose. The change
   would be to `HY_PAINTS` for the types built since 1980.
4. The town's brief says that the Crest Law protects old fronts. No code does so, and the account leaves it out.

### New Harbor City

1. The silted basin does not show. The old harbour is streets and houses with no trace of water, and the change would be
   a park or pool on one of its blocks where the basin lay.
2. The new harbour is not in the city file either (`sea` is null). Open water shows only in the backdrop.
3. A few modern types stand among the old harbour's houses on lots that were joined: about 115 `greenhouseflats` and 40
   `screenflats`. If the quarter were to look older, its `homes` mix or its share of rebuilding would change (`spare`).

### Palm Vista

1. The Roof Register lists famous roofs, and nothing on the streets marks a listed one. A plate beside the door could
   be a new piece in `tools/streetpalms.ts`.
2. Damp mud walls were underpinned in stone, and no old wall shows it. `adobehouse` and `adobestore` could have a
   stone foot on some buildings, by a new entry in the type's `done` list.
3. The hotels of 1956 left ground open, but only 3% of downtown lots are open and the lots are not beside the tall
   hotels. The `empty` share could be tied to a slab's own lot.

### Saguaro Springs

1. Cracked earth walls were tied to their floors, and no wall shows a tie plate or a buttress added later. This would
   be a new entry in `done` for `pueblohouse`, `tradingpost` and `territorialhouse`.
2. The two downtown bath districts of 1880 to 1912 would be protected in a real town. `bathhouse`, `railstore` and
   `springcottage` now stand scattered. A second `quarter` by the downtown north of the Old Pueblo would break the
   Earth Law with its pitched tin roofs and domes, and the two-storey shop limit with its rail stores.

### Sun Mesa

1. The siding's first town, of false fronts and kit cottages, would be a protected district beside the works in the
   south-west, where the oldest buildings are most common. It would break the Quarter Mile Rule and the Sun Ordinance.
   It needs a second `quarter`, which `Town` does not allow now.
2. Old owners would add sun panels to standing roofs. No building shows them, because no Sun Mesa type lists `solar`
   in `done`.

### Red Rock

1. The quarrymen's streets would be protected as a district on the southern rim. Their `campstore` fronts break the
   Park Style rule. They are drawn as scattered lots by `beside` now, and only 13 board stores remain.
2. Cracked stone shops were tied, and no `archshops` building shows a tie plate. It would be a new entry in `done`.
3. The Skyline Law depends on the view from Canyon Road's crest, and `high` uses a number of storeys alone. A true
   test would compare each roof with that line.

### Dry Gulch

1. The burnt ground has no building older than 1905, and its shops of 1914 to 1957 are mostly of boards. A stronger
   sign of the Brick Law would be more brick shops of 1891 to 1907 round the assay office. That needs a mix of its own
   there.
2. A street of the first board town would survive at the foot of the mesa, outside the fire, as a protected district.
   It would break the Brick Law's purpose and the Boardwalk Rule, since its fronts have no covered walk that joins
   them.
3. Old board buildings outside the fire had their chimneys lined with brick, and no drawing shows a new brick chimney
   on one. It would be a new entry in `done`.

### Brickport

1. The first kiln town would survive outside the fire's 2.4 blocks, east of the basin. The 210 buildings from before
   1885 are scattered now.
2. Overloaded warehouses were tied, and no `hoisthouse` or `quayhouse` shows tie plates. It would be a new entry in
   `done`.
3. A builder would buy from the nearest yard, so each part of town would have its own clay. The code gives each tract
   a few colours and has no yards on the map. Empire Point's `kilns` field does this.
4. The Chimney Rule allows nine storeys, and the tallest building has six. `weavetower` stands on no lot.

### Foundry Falls

1. The city has no protected quarter. The history calls for one of whitewashed `lampshop`, `moldercottage` and
   `mastervilla` buildings round the first furnace. The north-west holds more of the oldest buildings than any other
   part. It would break the shop limit of 1932 and, with its exchanges, the Light Law. It needs a `quarter` entry.
2. The Light Law asks every new building over four storeys to step back or open to a court. The code does not test for
   that. `beaconblock`, `daylightworks` and `skylightflats` have designs that step. `glowtower`, `truss`,
   `furnacehotel` and `foundrylofts` of five storeys or more should be checked and given a step or a court.
3. Renewed glass roofs look the same as old ones, so nothing needs to change there.

### Millbrook

1. **A preserved Green.** The history would have old houses on the Green survive the booms. Today the booms strike it
   as often as any street. Adding `spare` to the town's `quarter`, as Seacliff has, would keep more of its buildings
   of before 1896.
2. **A mill-row district.** A few blocks of `millrow` beside the works would be a natural protected quarter, against
   the Porch Order. Today rows are scattered at one front in 20. The town has one `quarter` field, so a second
   quarter needs a change in `tools/streethistory.ts`.
3. **The brook.** The town has no water, and the history says that the brook was put underground. A short open race
   beside a `wheelmill` would show where the town began. This needs a drawing.
4. **Coloured wood on the Green.** Houses of before 1826 would have kept their red or mustard for a time. Today every
   wooden wall there is white. This is the `paints` of the town's `quarter`.

### Steelton

1. **A foremen's quarter.** The first blocks of 1896 to 1930, with `foremanhouse`, `pressedrow`, `tincornice` and
   `ladlebar`, would be the protected district, for instance on the south-west blocks round 5th St to 8th St, near an
   office quarter. It would break the Two-Storey Shop Rule and show masonry-cased offices. Today such buildings are
   scattered. It needs a `quarter` with `spare`, an old `mix` and three storeys for shops in every year.
2. **The Company's office.** The twelve-storey works' office that set the first rule is not a building of its own in
   the town. It would be a landmark in `src/city-brick/steelton-dress.ts`.
3. **Stairs added to flats of before 1902.** The Stair Rule let an old block add an iron stair. No flats type of
   before 1902 exists, so nothing shows it.

### Fogcrest

1. **A captains' quarter.** The old landing would be the protected district, with `captainhouse`, `stickhouse`,
   `wharfstore` and `sailloft`, for instance by the river in the south-west or near its mouth. It would break the
   three-storey shop limit and could show bare grey redwood of before the Paint Rule. Today captains' houses are few
   and scattered. It needs a `quarter` with `spare`, a `mix` and `paints`.
2. **Unpainted houses of before 1889.** The Paint Rule bound new houses, yet all older ones wear its colours too. An
   early period of weathered redwood in the `wood` list of `paints` would show the difference.
3. **Lamps on every tall roof.** The history has every building over four storeys show a lamp.
   `src/streetshingletowers.ts` draws one on many shapes of its towers, and not every shape has been checked. Any
   shape without one would need it.

### Golden Hollow

1. **A vintners' quarter.** The first wine streets would be the protected district, with `vintnerhouse`,
   `cisternhouse`, `stonestore`, `stonewinery` and `cellarbar`, for instance beside the northern belt of cellars. Its
   three-storey houses would break the Sun Rule. Today they are spread over the town. It needs a `quarter` with
   `spare`, a `mix` and three storeys for houses in every year.
2. **Vine plots among the houses.** The Sun Rule protects vines inside the town. The vineyards today are outside it,
   and yards could be planted with rows of vines. This needs a drawing for the `yard` lots.
3. **Iron ties on fieldstone walls.** The history has old stone tied to its floors. Tie plates on `stonestore` and
   `stonewinery` in `src/streetharvestshops.ts` would show it.

### Twin Peaks Bay

1. **A tin quarter.** The steepest tin streets, for instance on West Peak beside Powder St, would be the protected
   district, with `tinlookout`, `balconyhouse` and `cablerow` in the paints of before 1912. Today booms strike them
   as they do any street. It would break no height rule, but it would break any later rule on fire or materials. It
   needs a `quarter` with `spare`, a `mix` and `paints`.
2. **A mosaic tower.** `mosaictower` is drawn and admitted, and none stands. It has at least six storeys, and few
   downtown lots allow that many. The town's downtown mix or its limit would have to favour one by the water.
3. **A measured View Law.** The law speaks of the pavement of the next street up. The code gives each zone a number
   of storeys and does not measure a roof against the street above. A check in `tools/streethistory.ts` could do so.

### Seacliff

1. **Hotels of seven storeys.** The Lighthouse Rule allows them on low ground. No block is zoned `downtown` in
   `src_world/city-coastal/seacliff/seacliff.ts`, so none stands. Zoning a block near North Strand or Harbour Strand
   as downtown would show them.
2. **Homes in the Old Harbour.** The quarter's `homes` list has stone towers, vaults and dovecote houses. All eight of
   its blocks are zoned for shops, so the list is never used. Zoning one block residential would bring them in.
3. **A sea side.** The rule speaks of walls that face the sea, and the code paints by year and material wherever a
   wall faces. A rule by facing would need a change in `tools/streethistory.ts`.

### Cedar Junction

1. **The two lines.** The history leads one railway round Cedar Hill and through the saddle, with a second crossing it there. The
   streets show two engines on short lengths of track and no line. A disused track bed along Gap Road or Hollow Lane
   would need a recipe of its own.
2. **Homes and shops beside the mills.** The history expects cabins and carriage houses beside the yards on the west side,
   as other works towns have through the field `beside`. The town does not set it, because `tools/streethistory.ts` counts
   a block with no other block within 1.6 blocks as one beside the works, and most of this town's blocks are that far
   apart. The change would be to ask for at least one neighbour there. It could change the finished cities that set
   `beside`, so each would have to be looked at again.

### Elm Grove

1. **Which lots carry the Covenant.** The history says that boards and plaster stand on land the college never owned. The
   code draws each building's material from what its type admits, wherever it stands. Showing the farmers' strips would
   need a material by place in `tools/streethistory.ts`.
2. **Halls of seven storeys.** The quads allow seven storeys in the middle, and the tallest that stand have six. A
   larger share of `sciencetower` and `glassforum` in the `downtown` mix would show more tall ones.
3. **The oldest years.** The seminary opened in 1836 and the oldest building that stands is of 1847, because
   `tools/streethistory.ts` counts a block's first year from its distance to a quad. A block that starts at the
   founding would need a year of its own.

### Gray Haven

1. **Six storeys downtown.** The history allows them from 1952 on the two blocks nearest the middle of a downtown. The tallest buildings
   there have five. A larger share for `seawallblock` and `mistglass` in the `downtown` mix would bring one in.
2. **The shingle bank.** The history says that a bank of shingle broke the waves before the Lee. Dock yards stand there now, on level
   ground. A low bank of stones along 41st St would need a recipe of its own.
3. **The sea wall.** The history says that the state built a concrete wall along the harbour after 1951. The city has a shore and no
   wall. One along the north shore, in the grey of `seawallblock`, would show where those offices come from.
4. **The dock yards' cost.** With every building left out, the busiest aerial view over the docks still draws 305,464 of its 313,687
   triangles. Dock yards (`dock`) take about 56,000
   of them and garages (`garage`) about 26,000, so saving there means simpler yards in every city.

### Pleasantville

1. **The railway.** The history brings the first line to the Old Depot in 1886, with sidings that ran north to the works.
   The streets show no track, stop or siding. A stop with a short length of disused track, on a lot of the Old Depot,
   would need a recipe of its own and a place in `PLE_YARDS`.
2. **Tomorrow Acres.** The history calls it one tract built from one drawing. The streets show its cottages in every part
   of the town where houses stand, between houses of later booms, and none in a matching row. The change would be a
   second area in `tools/streettowns.ts` with a mix of `tractcottage` and a high share of matching rows, for which the
   town has no field today, since `rows` holds for the whole town and it has one `quarter`.
3. **Halls in the Old Depot.** The history puts the town's halls round the stop, and 13 of the quarter's 133 buildings are
   a `spacehall`. That is more than its people need. It comes from the quarter's mix, which has no other type to give a
   lot of after 1954. A plain brick type of the later years would take their place.

### Maple Falls

1. **The race.** The history leads a channel from the falls west along the foot of the escarpment, and the mills of the Old
   Race stand on it. The streets show wheels and flumes on single lots and no channel between them. A strip of water
   along Falls St would need a recipe of its own.
2. **The rope tow.** The history opens one on the hill in 1950. The streets show ski lodges, ski houses and gear shops, and
   no tow or run. The slope of the west hill has room for a line of posts and a cleared strip.
3. **Homes and shops beside the mills.** The town sets neither `beside` nor `mills` in `tools/streettowns.ts`, for the
   reason given under "Cedar Junction".

### Willow Creek

1. **Homes and shops beside the works.** The history expects spinners' rows and plain stores beside the mills. The town sets
   neither `beside` nor `mills`, for the reason given under "Cedar Junction": 101 of its 185 blocks have no other block
   near enough, and `tools/streethistory.ts` would count them all as beside the works.
2. **The race.** The Millrace is protected because its buildings share the channels under them. Mills and bridge inns show
   an arch of water at their fronts, and no channel joins one to the next. A strip of open water along Miller St would
   need a recipe of its own.
3. **The grist mill of 1812.** The mill beside the weir stands for it as a landmark. The oldest building on a lot is of 1816, and
   the oldest creek mill of 1846, because a block's first year is counted from its distance to downtown.
4. **A floor inside the roof.** The Willow Rule meant the fourth storey for one. The code allows any fourth storey to flats
   and downtown, and `stonemillblock` and `villagebank` have plain walls there. A limit by type would need a change in
   `tools/streethistory.ts`.

### Rainier Bay

1. **Offices of seven storeys.** The amendment of 1960 allows them in the middle of a downtown, and the tallest built
   under it has six. A larger share of `bayglass` and `raintower` in the `downtown` mix would show more tall ones.
2. **Towers with loading yards.** The ten plain office towers of nine to 19 storeys are the stock ones that
   `src/docksite.ts` draws beside a shallow downtown dock. The history calls for offices in the town's own manner there,
   with coloured fins or timber. A dock's tower would need a drawing of its own, as `raiDock` has for its deep docks.
3. **The oldest years.** The landing dates from 1888 and the oldest building that stands is of 1894, because
   `tools/streethistory.ts` counts a block's first year from its distance to a downtown. The Slips would need a first
   year of its own.

### Puget Point

1. **Houses round standing firs.** The Covenant protects the firs on a lot, and few houses show one. The big firs stand on the
   pavements and on open ground, and only some designs have a trunk of their own. Showing more would need lots in
   `tools/streethistory.ts` that keep a circle clear for a tree.
2. **The Clearing without old firs.** The history says that its firs were planted after 1897. The dressing script plants the same big
   firs there as elsewhere. Smaller ones inside the quarter would need a height by place in `tools/dress/port-puget-point.ts`.
3. **Roofs before and after the Green Roof Rule.** `roofs` has one list of greens for every year, since old roofs grew moss by
   themselves. Bare grey shakes on some of the oldest would show the difference.
4. **The cost of the works.** The busiest view of the town's edge is an aerial one that was already at 296,222 triangles with
   the stock buildings. Dock yards (`dock`) take about 91,000 triangles in the whole town, so saving there means simpler yards in every city.

### North Harbor

1. **Offices of seven storeys.** The order of the second pumphouse allows them in the middle of a downtown, and the tallest
   that stand have six. A larger share of `silohotel`, `gridtower` and `containerhq` in the `downtown` mix, or wider
   `plots` there, would show some.
2. **More tall cold stores.** The clause of 1926 allows four storeys on a back street, and one cold store has them. The type
   draws its storeys at random between two and four in `tools/streethistory.ts`, so a larger share of `reeferstore` in the
   `backstreet` mix would show more.
3. **Painted plaster and brick from before 1909.** The history says that owners painted them later of their own will. The
   code draws `dockerhouse`, `cranemanhouse` and `dockersrow` in the shipping lines' colours whatever their year. A row of
   earlier paints for `stucco` in the town's `paints`, as `wood` has, would leave some fronts plain.
4. **Tanks on the offices' roofs.** The history gives every taller office a tank of fresh water. The offices in
   `src/streetboxtowers.ts` have plant and crowns on their roofs, and none is drawn as a tank.
5. **Draw calls in the aerial view over the docks.** The busiest one takes 216 draw calls where the limit is 200, and took 210
   with the stock buildings. Seen from above, few tiles are hidden, and each has its own signals, street-name plates and
   signs. Drawing those for several tiles together would save the calls in every city, and it is shared code.

### Ferryport

1. **The way between the lights.** The history puts the two harbour lights in line and keeps the ground between them low. The
   limits follow each building's zone and its distance from the middle of a downtown, and no rule reads the line itself. A rule on
   the line would need `high` in `tools/streettowns.ts` to be given a lot's place.
2. **The slipway.** The history begins with boats drawn up on a beach, and the quarter shows its houses and shops alone. A
   slip with a pilot boat on it would need a recipe of its own.

## The five special cities

Ravensgate, Futura, Inkwell, Storybrook and Fizzlebury have histories, and their streets do not follow them yet. Each page's table of
buildings is the list of types to draw. A map change below can be turned down without losing the rest of that city's history.

### Ravensgate

1. **The buildings.** The terraces, villas, chambers, banks, stores and pubs of today stay as the types of 1845 to 1901. The timber
   fronts, the wynds' brick houses, the Esplanade's one long front, the stucco, the model dwellings and the mansion flats are new.
2. **Map: the Shambles' lanes.** The quarter is one block of about 110 by 300 m, east of the street Shambles. Narrow lanes would cut it
   into small ones, with the market cross in the middle.
3. **Map: a station.** An iron train shed would take one wharf block on Moor Lane.

### Futura

1. **The buildings.** The white slabs, saucer towers, pylons, pedestal and butterfly houses and vaulted works of today stay as the types
   of 1955 to 1975. The other periods are new.
2. **The Colour Wheel.** Trim colours are spread evenly over the town today. They would deepen with distance from the fairground.
3. **Map: a larger Circle of Nations.** Its roundabout is about 60 m across. A circus as large as Inkwell's Union Circle would give its
   pavilions room to stand round it.

### Inkwell

1. **The buildings.** Today's terraces, cottages, shops, works and downtown blocks stay as the types of 1861 to 1892. The black houses,
   the comic towers, the clear-line houses and the open frames are new.
2. **Black walls.** The Block Yard needs walls filled with ink and lines drawn in paper. The drawing pass has to be tried on them by day
   and by night before the rest of the quarter is built.
3. **Map: the seams.** Diagonal Street, Pennsylvania Avenue and Bay Avenue would be lengthened, so that each reads as one line across
   the town.
4. **Map: street names.** The streets have stock names, such as 5th St and Laurel Ave. They would take names from the history, and its
   history page would be changed to match.

### Storybrook

1. **The buildings.** Today's crooked houses, corner shops and centre pieces stay as the types of 1914 to 2010. The printed houses, the
   moving shopfronts, the castles, the concertina flats and the tissue towers are new, and each needs a fold that
   `test/popupclip.ts` accepts.
2. **Map: the brook.** The town has no water. A brook of blue paper would run down the east side past the box works.
3. **Map: street names.** The streets have stock names here too.

### Fizzlebury

1. **The buildings.** Today's towers, pod houses, bell-roofed shops and barrel-roofed works stay, as the plainest buildings in the town.
   Every type on the history page is a new drawing. Each is bendy and top-heavy, with plain walls round one silly thing, as the page's
   habits of shape ask.
2. **The Flummox.** It would be a second landmark, asleep in the Kite Meadow beside Crumpet Street, near the knitting works. Its side would
   rise and fall as it breathes, and its blanket would run back to the works.
3. **Map: the meadow.** The Kite Meadow is one block about 60 m across. It would be joined to a block or two beside it to hold a sleeping hill.
4. **Map: the Queue.** The blocks along Crumpet Street from the west gate would be lotted for carts, in a line that faces the meadow.
