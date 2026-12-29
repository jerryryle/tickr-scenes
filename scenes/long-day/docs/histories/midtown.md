# Midtown

Midtown is a dense city of narrow lots, whose towers follow two zoning laws and stand beside old buildings whose owners
never sold.

## How Midtown grew

**1846 to 1889, farms into lots.** Four villages stood on the site, each on its own road. Their farms were cut into lots
5.7 to 9 m wide, since a house needed no more and a seller got more lots from a field. The width was the length of a
timber floor beam that needs no post under it. The first houses were plain Federal rows. From 1862 builders bought a few
lots at a time on the side streets and put up brownstones, and on the avenues they built tenements over shops. The
quarries' brown stone could be cut fast into fashionable fronts and laid as a thin face over brick. 927 brownstones
still stand, the commonest building in the city.

**1890 to 1915, the first boom.** Lifts and steel frames had arrived, and in 1885 the council had already given shops
and back streets eight storeys and downtown up to 20. Garment makers put up lofts behind the avenues. Hotels, stores and
theatres followed the crowds. Families with money built limestone houses. Landlords packed the rest into tenements whose
middle rooms had no window. Doctors and reformers blamed them for sickness, and in 1901 the council passed new rules for
flats. They could be built up to nine storeys on wider lots with light courts, and the old tenement plan ended with the
permits already granted, in 1904.

**1916 to 1931, the first zoning law.** By 1915 straight-sided offices were filling the streets with shade, and
shopkeepers complained that the lofts and their crowds were coming up the avenues. The council passed the first zoning
law in 1916. It let a building rise higher than before, as long as it stepped back. Developers answered with ziggurats,
slim Art Deco towers and apartment houses with terraces at the top, and rebuilt 42 older downtown lots in 100. A project
had to join lots to have anything left to build after its steps, so 130 buildings of these years are over 20 m wide.
Owners who would not sell were built round.

**1932 to 1954, the pause.** The crash and the war stopped nearly all building. 42 buildings date from these years. The
rents that owners could charge were low, and the old houses wore out slowly.

**1955 to 1979, the plaza.** After the war firms wanted open floors with air conditioning, and glass walls to go with
them. A stepped tower gives its best floors away. The council saw slabs built to one side of their lots and liked the
light they left. In 1961 it passed a second zoning law, which gave extra height to a tower that left a plaza. Slabs of
up to 24 storeys stood back behind paving, and white-brick flats took whole rows of tenements. Half of the buildings of
1955 to 1975 are over 20 m wide. Then money ran out, and eight buildings date from 1976 to 1979.

**1980 on, whatever is left.** Large sites were few and dear. Builders put towers of glass on the ones they could join,
up to 28 storeys. Elsewhere they bought single house lots and went up. 334 slivers stand on lots one house wide, over
the roofs of brownstones that were never sold.

| Period | Buildings standing | Tallest |
|---|---|---|
| Until 1861 | 10 | 3 storeys |
| 1862 to 1889 | 1,396 | 6 storeys |
| 1890 to 1915 | 1,068 | 14 storeys |
| 1916 to 1931 | 620 | 25 storeys |
| 1932 to 1954 | 42 | 12 storeys |
| 1955 to 1979 | 243 | 24 storeys |
| From 1980 | 446 | 28 storeys |

## Why Midtown is zoned as it is

1. **The downtowns** are four, in the north-west, north-east, south-west and south-east, where the first villages stood
   on their roads. When the farms between them were built over, the old crossroads kept the shops and the dearest land,
   and the towers followed.
2. **The shops** ring the downtowns and line the avenues between them, since those were the old roads.
3. **The flats** reach 4.2 blocks from a downtown, further than in the other towns here, and follow the shopping streets
   beyond that. The city had more workers than houses, and trams along the avenues let them live further out.
4. **The houses** are in the middle and the north, on the side streets between the avenues. They were built first and
   the brownstones' owners kept trade out of them. Their corners are zoned for flats, because a corner has light on two
   sides and faces the avenue's traffic, where nobody wanted a parlour.
5. **The works** have one block of land in the middle of town, and smaller ones in the north and south-west. This was
   low ground between the villages that nobody wanted for houses.
6. **The back streets** are the side streets of shopping blocks, and of downtown blocks outside the innermost part.
   Carriages, freight and scenery could not be unloaded on the avenues, so stables, lofts and stage doors went there.

## Midtown's zoning and building laws

The limits are in `tools/streettowns.ts`. A range runs from the edge of a downtown to its middle. Every law binds new
work only, so each one left a layer of buildings that the next would not have allowed.

| Zone | Limits by year |
|---|---|
| Houses | The limit is 5 throughout. |
| Flats | The limit is 6 until 1900, 9 from 1901, 13 from 1916 and 12 from 1950. |
| Shops | The limit is 5 until 1884, 8 from 1885, 12 from 1916 and 14 from 1961. |
| Back streets | The limit is 5 until 1884, 8 from 1885 and 11 from 1916. |
| Downtown | The limit is 5 until 1884, 9 to 20 from 1885, 14 to 30 from 1916 and 13 to 32 from 1961. |

1. **The house limit** (from the start). Streets of houses are held to five storeys. That is what a family house with a
   stoop, a parlour floor and servants' rooms at the top needs, and the most that anybody climbs. No later law has
   touched it, because the owners of the brownstones asked each time to be left out.
2. **The first tall buildings** (1885). The council had held everything outside flats to five storeys, since nobody
   rented above that without a lift. Safe lifts ended that reason. Shops and back streets got 8 storeys, which was as
   far as a loft's brick walls could carry its floors. Downtown got 9 at the edge and 20 in the middle, for steel
   frames. Lofts, great hotels and `gothicoffice` used it, and stand straight up from the street.
3. **The flats rules of 1901.** The six-storey tenement filled its lot and left its middle rooms dark. A room gets
   daylight only about twice as deep as its window is high, so a deep building needs a court. The council asked for
   light in every room, and paid the builders with height: nine storeys in place of six. `newlawflat` needs a lot of 9 m
   or more. Half of those over 13 m wide have a court cut into the front, 2.8 to 4.2 m across. Joined lots gained, and
   single ones did not.
4. **The first zoning law** (1916). It answered the shade of the first towers. A street gets sky over the shoulders of a
   building that steps back, so height was allowed for steps: 14 to 30 storeys downtown, 12 for shops, 11 for back
   streets and 13 for flats. It had these effects.
   1. A `ziggurat` stands sheer for 30 to 48 per cent of its upper storeys, and never for fewer than four. It then goes
      back in terraces, or climbs as a tower at one end, or as two shoulders round a court.
   2. A `decotower` puts its height into one slim shaft over a base on the whole lot, since a shaft that covers little
      of its lot throws a narrow shadow.
   3. Four in five of the `loftworks` built after 1916 with more than six storeys have their top two to four storeys set
      back.
   4. Seven in ten of the `prewarflats` built from 1922 with eight storeys or more step back at the top, over one to
      three storeys, and the tenants there got terraces.
5. **The flats limit of 1950.** Flats came down from 13 storeys to 12. New blocks had flat roofs and no steps, so they
   threw more shade than the old ones at the same height, and the council took a storey back for it. `whitebrick` was
   built to it.
6. **The second zoning law** (1961). Stepped towers wasted steel and gave dark lower floors. A tower that leaves open
   ground gives light to the street too, so the council paid for a plaza in height. The middle of a downtown went to 32
   storeys and shops to 14. A `plazaslab` stands 3.4 to 6 m back behind paving. At the edge of downtown the plain limit
   went down from 14 to 13. Owners of large sites gained, since a small lot has no room for a plaza.
7. **The width rule.** Outside the types that start taller, a building may have 1.5 storeys for each metre of front.
   That is about five times as high as it is wide, beyond which wind sways a frame enough for people to feel it. It
   holds a `sliver` on one lot to what its width allows, and an office must join lots to be tall.

## What survives against the rules

Midtown has no protected quarter. Old buildings stand all over the city beside towers, because the laws never reached
back and because the laws themselves made single lots hard to use.

1. **Holdouts.** 212 small old houses over shops stand between larger buildings. Downtown a project takes at least two
   lots where it can, and an owner who refused was built round. Once the neighbours were up, the lot was too narrow for
   anything the width rule would make worth building. The owners may let the wall for signs, and have done so in the
   theatre streets.
2. **Brownstones.** 927 stand. The house limit is why: a new house may be no taller than the old one, so nobody gains by
   pulling one down.
3. **Tenements.** 529 stand, all older than 1905, on the plan that the rules of 1901 forbade. They were unsafe in a
   fire, with one wooden stair. Their owners had to give tenants a second way out, and most hung an iron fire escape on
   the front. It can be seen zigzagging down three in four of the fronts that were not redone. The others have theirs at
   the back. The brick, the cornices and the rooms stayed.
4. **Straight-sided offices and lofts.** Those from before 1916 have no steps, and `gothicoffice` and `loftworks` of
   those years still stand sheer at the pavement.
5. **Flats of 13 storeys.** Five apartment houses from between the wars have one storey more than flats have been
   allowed since 1950.
6. **Theatres.** 62 playhouses stand. A playhouse fills a wide lot with a low building, which the height rules make
   worth less than an office. The shows still pay. Where an owner did build, the theatre was kept inside a tower's base,
   and eight `theatretower` buildings are of that kind.
7. **The exceptions builders were given** are the height for steps from 1916, the height for a plaza from 1961, and the
   corners of house streets zoned for flats. Each went to owners who could join lots.

## How Midtown's lots were built up

House lots are 5.7 to 7.2 m wide, shop lots 6 to 7.8 m, back-street lots 6.2 to 8.6 m and downtown lots 6.4 to 9 m. The
downtown lots were cut for houses, so an office always needs a second. Downtown a project always takes at least two lots
where it can, and may put together 42 m. An owner who would not sell is left between them, and 212 small old houses over
shops still stand that way.

Each cell gives the share of the older lots that the boom rebuilt and, in brackets, the chance that a project took the
next lot too.

| Boom | Houses | Flats | Shops | Back streets | Downtown |
|---|---|---|---|---|---|
| 1890 to 1915 | 20% (12%) | 36% (45%) | 36% (50%) | 36% (50%) | 22% (72%) |
| 1919 to 1931 | 7% (60%) | 20% (78%) | 30% (72%) | 24% (65%) | 42% (72%) |
| 1955 to 1975 | 5% (60%) | 13% (80%) | 15% (70%) | 12% (60%) | 26% (80%) |
| 1980 to 2022 | 5% (0%) | 9% (35%) | 14% (50%) | 10% (45%) | 26% (72%) |

Neighbours differ most here because the booms were so uneven: a house of the 1860s stands beside a slab of the 1960s.
Matching rows are rare, at 2.5 house fronts in 100, and most builders took one lot at a time. Half the downtown blocks
have buildings that run through to the street behind. Only 1 to 2 lots in 100 are empty.

**The theatre streets** are not a mapped quarter. Playhouses are among the likeliest buildings on back streets, shopping
streets and downtown lots, and unlike other landmarks they may stand on every front of a block. Theatres, hotels,
department stores, bars and arcades each have a building type that their own lot favours.

## Midtown's buildings

| Type | Years | Storeys | Standing | What it looks like | Why it was built |
|---|---|---|---|---|---|
| `federalrow` | 1830 to 1862 | 2 to 3 | 11 | It is a plain brick house of three bays with stone lintels and a pitched roof with dormers. | It is the oldest house, from the first lots cut out of the farms. |
| `brownstone` | 1862 to 1895 | 3 to 5 | 927 | It is a row house with its parlour up a stoop, Italianate, neo-Grec or Romanesque, some with an oriel or a bay. | Builders filled the narrow side-street lots with it after 1862. |
| `limestonehouse` | 1893 to 1918 | 4 to 5 | 497 | It is a town house with a bowed or flat stone front, or a Georgian one of brick over limestone. | The first boom built it for owners with money, at the limit of five storeys. |
| `carriagehouse` | 1870 to 1915 | 2 to 3 | 155 | It is a stable with one wide arch and a hayloft door under a hoist, now a studio or a garage. | Big houses kept their carriages on the back streets. |
| `tenement` | 1878 to 1904 | 5 to 6 | 529 | It is a narrow brick walk-up with a fire escape zigzagging down it and a pressed-metal cornice. | Landlords packed the avenues' narrow lots until the flats rules of 1901 ended the plan. |
| `newlawflat` | 1902 to 1929 | 5 to 6 | 125 | It is a wider walk-up of striped, panelled or piered brick, often parted by a court. | The rules of 1901 let flats rise, and a wider lot lets light in. |
| `prewarflats` | 1908 to 1941 | 6 to 15 | 94 | It is an apartment house with a limestone base, a brick shaft and a crown of terracotta or terraces. | Joined lots of 13 m or more and the limit of 13 storeys from 1916 made room for it. |
| `whitebrick` | 1955 to 1974 | 7 to 18 | 138 | It is a big block of pale glazed brick with balconies over a glass lobby. | The boom of 1955 joined more lots than any other. |
| `sliver` | 1980 to 2022 | 7 to 14 | 334 | It is a tall thin block of glass, metal or brick one house wide, with its top storeys set back. | After 1980 only single lots were left on most streets. |
| `playhouse` | 1900 to 1930 | 2 to 4 | 62 | It is a theatre front with blind arches, a loggia, a temple front or a horseshoe arch, and a stage house behind. | The theatre streets grew in the first boom. |
| `signhouse` | 1895 to 1935 | 3 to 6 | 53 | It is a small old building whose upper front is a flat wall for signs. | Its owner kept the building and let the wall to the shows. |
| `grandhotel` | 1902 to 1931 | 8 to 18 | 15 | It is a stone base and a shaft in up to three wings, under a copper mansard, a balustrade or a chateau roof. | Visitors to the theatres filled it, and the 1885 limits gave it height. |
| `loftworks` | 1890 to 1931 | 6 to 14 | 103 | It is broad windows between piers over a shop or a freight door, with a heavy top. | The garment trade needed light and floor space behind the avenues. |
| `holdout` | 1868 to 1910 | 2 to 4 | 212 | It is a small, faded and patched old house over a shop. | Its owner would not sell to the towers. |
| `automat` | 1912 to 1948 | 1 to 3 | 18 | It is one tall room behind a great window, for quick meals or a bank. | It served the crowds of the avenues and theatres. |
| `eatery` | 1880 to 1935 | 3 to 5 | 230 | It is an old town house with a shopfront under an awning and flower boxes above. | Restaurants took over old houses near the theatres. |
| `departmentstore` | 1896 to 1930 | 5 to 9 | 6 | It is show windows between giant piers under a deep cornice, with a clock, a dome or flags. | It needs 22 m of front, which only a project with joined lots had. |
| `retailbox` | 1986 to 2022 | 2 to 4 | 61 | It is a calm flagship shop, mostly glass, with a framed portal, shifted boxes or fins. | The last boom rebuilt shop lots with it. |
| `ziggurat` | 1917 to 1940 | 12 to 28 | 19 | It is a brick or stone mass that goes up in terraces like a wedding cake. | The law of 1916 shaped it. |
| `decotower` | 1925 to 1941 | 16 to 32 | 4 | It is unbroken piers up a slim shaft to a crown of blocks, fins, copper, a lantern or arches. | The law of 1916 let height go into a slim shaft. |
| `gothicoffice` | 1905 to 1931 | 9 to 24 | 13 | It is a slender tower with pointed windows and a pierced, spired or steep-roofed top. | It used the downtown limits of 1885 and 1916. |
| `leverslab` | 1950 to 1968 | 10 to 24 | 22 | It is a thin slab of glass and coloured panels to one side of a low podium. | It is the glass office of the years before the plaza law. |
| `plazaslab` | 1961 to 1978 | 14 to 30 | 14 | It is a dark or pale slab behind a paved plaza, with a pavilion or a covered way. | The law of 1961 paid for the plaza in height. |
| `sliptower` | 1978 to 1994 | 14 to 30 | 22 | It is bands of granite and mirror glass over an arcade, cut to a slope, notched or bowed. | The last boom built it on large downtown sites. |
| `theatretower` | 1969 to 1990 | 14 to 28 | 8 | It is an office or hotel slab on posts over a broad blank box that holds a playhouse. | A theatre could stay on its street under the height above it. |
| `pencil` | 2004 to 2023 | 18 to 32 | 0 | It is a very thin shaft over a small base, with open storeys for the wind to blow through. | It was drawn for a joined pair of lots under the limit of 32 storeys, and none stands yet. |
| `greenglass` | 2000 to 2023 | 12 to 28 | 28 | It is glass volumes over a finned podium, with planted terraces. | The last boom built it on the largest sites. |

The city also uses `church` from Ironworks, and the common types (`docs/long-day-histories.md`) `decoapts`, `bank`,
`midoffice`, `decoshop`, `brickshop`, `officeblock`, `setback`, `slabtower`, `postmodern` and `glasstower`.

## Midtown's materials and colours

1. **Brownstone** faces the houses built before 1900, in browns from dark chocolate to tan.
2. **Dark brick** is the other old wall. Until 1905 it is oxblood, plum and soot, and from 1905 to 1948 buff and tan are
   mixed with red.
3. **Limestone** takes over from brownstone in 1900. It is cream and grey, and faces houses, hotels and offices until
   1948.
4. **Glazed tile and terracotta** dress theatres, stores and offices until 1950, in cream, deep green, plum and oxblood.
5. **White brick** belongs to the flats of 1948 to 1980.
6. **Bronze metal and dark glass** cover the slabs until the 1980s, and pale blue glass the towers after 1985.

A house that may be brick or stone is less often brick than in the brick towns (`masonry` is 0.45), so the side streets
stay brown and cream. The dark walls with gold trim are the ground for the theatres' lights.
