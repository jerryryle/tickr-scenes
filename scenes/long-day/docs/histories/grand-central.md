# Grand Central

Grand Central is a town that four railways built, each round a terminus of its own, before they joined in one station.

## How Grand Central grew

**1858 to 1883, four termini.** Four railway companies reached the town within a few years of each other. None would
share a station, so each bought its own ground and built a terminus with shops, lodgings and offices round it. The town
has four small downtowns in place of one for that reason. Between them went streets of houses 6.4 to 7.8 m wide. The
council held everything to four storeys, and builders put the top one inside a mansard roof, which made a house of four
look like one of three. Many roofs were wooden shingle, which was light and cheap.

**1884, the cinder fire.** A spark from an engine set light to a shingle roof beside the line, and the fire ran along
the street from roof to roof. The railways' insurers faced a claim for every house within sight of a track. They backed
the council in passing the Cinder Law within the year, which asked for copper, slate or tile on every new roof. The
companies then sold sheet copper from their own workshops at a low price, since it was cheaper than paying for fires.

**1885 to 1899, railway money.** The council raised the limits in the same year as the Cinder Law, because the companies
wanted warehouses and head offices, and a fireproof roof made a taller building less of a risk. The companies and their
suppliers rebuilt more than a third of the older downtown lots, and as many on the back streets. They built in red brick
and rough brownstone with round arches. 1,045 buildings of those years still stand.

**1900 to 1919, one station.** Four termini cost four times as much to run, and passengers had to cross town to change
trains. The companies agreed to join. In 1911 they opened one grand station, sank their tracks in a cutting west of it,
and roofed the cutting over. The roof was a new piece of ground in the middle of town, and they leased it in large plots
as Terminal City, to pay for the station. The tracks could be covered only because the lines were changing to electric
engines, which make no smoke. That was done in 1912, and with the sparks gone the Cinder Law lapsed. Roofers had been
trained on copper, and builders kept to it.

**1920 to 1954, the copper heads.** Until 1920 no building in Terminal City could pass nine storeys. Deeper footings
between the tracks then allowed taller ones, and the companies' leases let a shaft go up behind the old cornice line.
Offices and hotels rose behind the station with copper pyramids, domes and spires, up to 24 storeys. The crash ended it.
32 buildings date from 1932 to 1954.

**1955 to 1985, the railways fail.** Cars and aeroplanes took the passengers. The companies sold yards and building
rights to stay alive. Buyers stood slabs on columns over glass shops, put plain flats where yards had been, and roofed
them all in tar because nothing asked for more. 249 buildings date from these years.

**1986 on, the roof law.** People living in the old streets saw grey roofs spreading below their windows, and tar roofs
leaked and had to be renewed. In 1986 the council asked for copper, zinc or slate-coloured roofs on new buildings. By
then people were moving into the empty warehouses. Builders filled narrow lots with houses whose upper part is all
metal, and offices got glass halls shaped like the old train sheds.

| Period | Buildings standing | Tallest |
|---|---|---|
| Until 1883 | 753 | 4 storeys |
| 1884 to 1899 | 1,115 | 10 storeys |
| 1900 to 1911 | 354 | 8 storeys |
| 1912 to 1919 | 183 | 16 storeys |
| 1920 to 1931 | 378 | 24 storeys |
| 1932 to 1954 | 32 | 18 storeys |
| 1955 to 1985 | 249 | 20 storeys |
| From 1986 | 309 | 21 storeys |

## Why Grand Central is zoned as it is

1. **The downtowns** are four, in the north-west, south-west, east and south-east. Each stood round one company's
   terminus.
2. **The works** fill the middle, between the four, and the eastern edge. The middle is where the companies' yards and
   engine sheds met, and freight still needs the flat ground there.
3. **The shops** ring each downtown, and join them along the streets passengers once took from one terminus to another.
4. **The flats** reach 3 blocks from each downtown and follow the shopping streets, where railway clerks walked to work.
5. **The houses** are in the north-east, the middle north and the south, on ground that no company had bought. It was
   quieter and further from the smoke. Their corner lots are zoned for flats, since a corner has light on two sides.
6. **Terminal City** is the blocks west of the station, over the sunk tracks. Its streets had to follow the cutting, and
   nobody lived there, so none of its house lots went to the leases.
7. **The back streets** are the side streets of shopping blocks, and of downtown blocks outside the innermost part.
   Goods came to them from the yards.

## Grand Central's zoning and building laws

The limits are in `tools/streettowns.ts`. A range runs from the edge of a downtown to its middle. Every law binds new
work only.

| Zone | Until 1883 | 1884 to 1911 | 1912 to 1954 | From 1955 |
|---|---|---|---|---|
| Houses | 4 | 4 | 4 | 4 |
| Flats | 4 | 6 | 7 | 7 |
| Shops | 4 | 6 | 8 | 8 |
| Back streets | 4 | 7 | 8 | 8 |
| Downtown | 4 | 6 to 10 | 11 to 27 | 9 to 23 |

1. **The four-storey limit** (until 1883; always for houses). The town's fire engines worked from hand pumps, whose
   stream reached a fourth-floor window and no higher. The mansard storey of `mansardrow` and `mansardshop` puts a floor
   of rooms inside the roof under that limit.
2. **The Cinder Law** (1884 to 1912). Every new roof in every zone had to be copper, slate or tile, because a spark that
   lands on them goes out. Old roofs were left alone. A shingle roof lasts about 25 years, though, and its next one was
   a new roof under the law. That is why houses from before 1884 now have copper, slate or tile as well. The law's
   palette is copper green, slate and a dark red tile, and it shows most on steep roofs: mansards, turrets, hips, cones
   and the domes of `frenchflats`.
3. **The end of the Cinder Law** (1912). It lapsed when the lines went electric, since its reason was gone. Until 1955
   the palette of new roofs is still copper and slate, by habit and because the town's roofers knew it.
4. **The limits of 1884.** Steam pumps had replaced the hand pumps, and the companies wanted height. Flats and shops got
   6 storeys, which is as far as tenants would climb. Back streets got 7, one more, for warehouses worked by hoists,
   where goods and not people went up. Downtown got 6 to 10, as high as thick brick and stone walls could sensibly go.
   `archwarehouse` and `lineoffice` were built to it.
5. **The limits of 1912.** Steel frames and electric lifts had come, and the station had made the ground dear. Downtown
   got 11 storeys at the edge and 27 in the middle, shops and back streets 8, and flats 7. Hotels, offices and the
   copper towers used it.
6. **Terminal City's nine storeys** (1911 to 1919 on its downtown lots, and still in force on its shopping and back
   streets). The buildings there stand on columns set down between the tracks. The first columns were sized for nine
   storeys, and the company's engineers would sign for no more. A `terminalblock` has its main cornice at 34 m whatever
   its number of storeys, because the leases asked for one line along the streets.
7. **The shafts behind the cornice** (from 1920). The tracks had been laid out again with room for deeper footings, and
   the limit on downtown lots there became 13 to 27 storeys, and 11 to 25 from 1955. The leases kept the line at 34 m,
   so a `coppertower` stops its street front there and its slimmer shaft goes up behind.
8. **The limit of 1955.** Downtown came down to 9 storeys at the edge and 23 in the middle. The council had seen the
   first slabs, which rise without a step, and cut the height so that they would throw no more shade than a stepped
   tower. No rule asked for a kind of roof, and roofs were tar.
9. **The roof law** (1986). A new building anywhere must have a roof of copper, zinc or a slate colour. A metal roof
   laid in sheets sheds rain and snow from a slope and lasts several times as long as tar. The law also meant the town
   to look like itself from its own upper windows. The shapes follow the material: sawteeth, gables and barrels on
   `zincinfill`, train-shed roofs on `newdepot`, and a coloured vault, wedge or crown on `trainshedtower`.
10. **The width rule.** Outside the types that start taller, a building may have 1.25 storeys for each metre of front,
    so tall ones need joined lots or Terminal City's plots.

## What survives against the rules

The town has one quarter with rules of its own, and it is the newer part. The rest of its old buildings outlived the
laws without being named in any.

1. **Terminal City's cornice.** Its limit of nine storeys for shopping and back streets is older than the taller limit
   next door, and was never lifted there. The companies wrote it into the leases, and the leases still run. The council
   follows them. On the quarter's downtown lots a new building may go higher, as the `trainshedtower` buildings do.
2. **The owners who never sold.** Of the 169 buildings in the quarter, 39 are older than 1911. They are mostly mansard
   houses beside the cutting. The companies needed only the ground over the tracks, and these stood on rock at its edge.
   The leases do not bind them, so they keep their own heights and roofs.
3. **Mansard houses.** 616 `mansardrow` houses stand, from before and just after the Cinder Law. The house limit of four
   storeys means a new house would be no bigger. Those that had shingles now have metal or slate, laid on the same
   mansard with its dormers.
4. **Tar roofs.** The buildings of 1955 to 1985 break the roof law of 1986. A flat tar roof is safe if it is mended, so
   nobody has to change one.
5. **Warehouses.** Freight left, and the yards' trades with it. 26 `freightlofts` were saved because people would live
   in them. Their owners could change windows and add a storey or two set back, and had to keep the brick walls and the
   loading doors.
6. **The railways' terraces.** 80 `porterrow` houses stand by the works. The companies sold them to the tenants when
   they failed.
7. **The exceptions builders were given** are the seventh storey for warehouses in 1884, the shafts in Terminal City,
   and the corners of house streets zoned for flats. The railway companies gained by the first two.

## How Grand Central's lots were built up

House lots are 6.4 to 7.8 m wide, shop lots 6.8 to 9 m, back-street lots 8 to 11.5 m and downtown lots 8.4 to 12.5 m,
all wider than Midtown's. A project may put together 36 m downtown and 28 m elsewhere.

Each cell gives the share of the older lots that the boom rebuilt and, in brackets, the chance that a project took the
next lot too.

| Boom | Houses | Flats | Shops | Back streets | Downtown |
|---|---|---|---|---|---|
| 1885 to 1899 | 12% (12%) | 24% (40%) | 28% (36%) | 36% (60%) | 40% (60%) |
| 1902 to 1914 | 6% (40%) | 18% (60%) | 14% (50%) | 8% (50%) | 24% (72%) |
| 1920 to 1931 | 5% (70%) | 14% (75%) | 14% (50%) | 8% (50%) | 40% (74%) |
| 1955 to 1976 | 4% (40%) | 7% (60%) | 10% (50%) | 8% (40%) | 17% (76%) |
| 1986 to 2022 | 5% (12%) | 9% (40%) | 12% (45%) | 12% (45%) | 18% (72%) |

Matching rows are very rare, at 1 house front in 100, apart from the railways' own. Neighbours differ mostly in their
roofs, since each type has several: a mansard may be straight, hollow or swelling. Three downtown blocks in ten have
buildings that run through to the street behind. Blocks keep back gardens. Empty lots are yards among houses and flats
and car parks elsewhere, and are commonest on back streets, at 3.5 in 100.

Three parts of the town have builders of their own.

1. **Terminal City** is the blocks over the sunk tracks, west of the station. Its ground was leased from 1911 in plots
   13 to 19 m wide, and 95 shop and office lots in 100 went to the leases' own types. Its older fronts share a height.
   Of the 169 buildings there, 130 date from 1911 or later. The others belong to owners who never sold.
2. **The streets beside the works** are those where at least three blocks in ten round them are industry. They have
   warehouses, merchants' houses, lodgings for railway workers and taverns, on 6 shop lots in 10 and 2 house lots in 10.
3. **The railways' rows** stand where half the blocks round a street of houses are industry. A company built 20 house
   fronts in 100 there as one terrace of `porterrow`.

## Grand Central's buildings

| Type | Years | Storeys | Standing | What it looks like | Why it was built |
|---|---|---|---|---|---|
| `mansardrow` | 1864 to 1894 | 3 to 4 | 616 | It is a row house under a straight, hollow or swelling mansard, some with a pavilion or a small tower. | The first streets between the termini were built under the four-storey limit. |
| `romanesquehouse` | 1884 to 1904 | 3 to 4 | 336 | It is a rough stone or brick house with a round-arched way in and a tower, a gable or a spired oriel. | Railway money rebuilt streets in stone after the fire of 1884. |
| `porterrow` | 1868 to 1905 | 2 | 80 | It is a plain brick terrace house with one idea repeated along the row, such as a gable or a long porch. | The railway companies housed their porters beside the works. |
| `boardinghouse` | 1876 to 1914 | 3 to 5 | 150 | It is brick lodgings with many small windows, and galleries, a porch or a timber loggia. | Train crews slept in it between shifts. |
| `frenchflats` | 1888 to 1916 | 5 to 7 | 43 | It is flats in the Paris manner, with iron balconies, a mansard of two storeys and domes or pavilions. | The limit of 1884 let flats rise, and the Cinder Law put copper on their roofs. |
| `gardencourt` | 1914 to 1938 | 4 to 6 | 41 | It is brick flats round a garden, behind a gatehouse or between wings, under steep roofs. | Builders of flats joined lots of 14 m or more after the lines went electric. |
| `zincinfill` | 1988 to 2023 | 3 to 5 | 188 | It is a calm new house whose upper part is copper or zinc in sawteeth, gables or barrels. | The roof law of 1986 asks for the metal. |
| `signalcottage` | 1862 to 1890 | 1 to 2 | 52 | It is a small gabled or hipped cottage of brick or board, some with a lookout on the roof. | It is the oldest house by the line. |
| `mansardshop` | 1864 to 1896 | 3 to 4 | 228 | It is a narrow shop with homes over it under a mansard, a pavilion or a gambrel gable. | The first shops round the termini had to stop at four storeys. |
| `cornerblock` | 1884 to 1910 | 3 to 5 | 49 | It is an ornate block of brick and stone with oriels, gables, a great arch or stripes, and a turret on a corner. | The boom of 1885 rebuilt shopping corners. |
| `stationtavern` | 1870 to 1916 | 2 to 4 | 108 | It is a saloon behind panelled timber and small panes, with rooms over it. | Travellers and railway workers drank by the stations. |
| `commissionhouse` | 1872 to 1912 | 3 to 5 | 139 | It is a merchant's house with wide openings under an iron canopy, and loading doors under a hoist. | Produce came in by rail and was sold beside the works. |
| `archwarehouse` | 1884 to 1910 | 5 to 7 | 23 | It is a great warehouse of giant arches under small windows, with corner pavilions or a gabled middle. | Railway money built it when back streets could rise to seven storeys. |
| `freighthouse` | 1862 to 1912 | 1 to 2 | 1 | It is a long low shed of arched doors under a deep roof on brackets. | The railways loaded goods in it beside their tracks. |
| `freightlofts` | 1884 to 1912 | 4 to 7 | 26 | It is an old warehouse with new glass, balconies and a storey or two on top. | People moved into the warehouses from the 1980s. |
| `dinercar` | 1926 to 1956 | 1 | 15 | It is a dining car set down on a lot before a brick kitchen, square-ended, streamlined or flared. | Railway coaches gave the town its shape for a diner. |
| `newdepot` | 1986 to 2023 | 2 to 5 | 87 | It is new shops under a roof of barrels, sawteeth, copper folds or one long curve. | The roof law of 1986 and the old train sheds shaped it. |
| `terminalblock` | 1909 to 1931 | 7 to 9 | 54 | It is limestone or buff brick over a tall street arcade, with its cornice at 34 m. | Terminal City's leases kept one cornice line. |
| `railhotel` | 1902 to 1931 | 8 to 16 | 32 | It is a brick or stone hotel under a steep roof, as a chateau, twin towers or wings round a court. | Passengers of the termini and then of the grand station filled it. |
| `lineoffice` | 1884 to 1912 | 5 to 10 | 31 | It is rough red or buff stone with its floors gathered under tall arches, and a tower, turret or gables. | Each railway company built its own head office. |
| `coppertower` | 1920 to 1937 | 14 to 28 | 21 | It is a front up to the 34 m cornice, and a slim shaft behind it with a copper pyramid, dome, lantern or spire. | Offices rose behind the station after 1920, and builders kept to copper. |
| `ticketoffice` | 1892 to 1936 | 1 to 3 | 68 | It is a small ornate building round one great room, as an arch, a temple or a domed corner. | The companies sold tickets in the streets round the stations. |
| `airrightsslab` | 1955 to 1978 | 9 to 22 | 42 | It is a glass shop front, an open storey of columns, and a slab standing on them. | The failing railways sold their yards from 1955. |
| `trainshedtower` | 1985 to 2023 | 9 to 24 | 31 | It is a vaulted glass hall on the pavement before a tower with a coloured metal top. | The law of 1986 asked for the roof, and builders remembered the sheds. |
| `concourse` | 1908 to 1942 | 2 to 3 | 50 | It is shops either side of a tall glazed arch, the end of a skylight over a passage. | Passengers walked through it from the station. |

From other towns it uses `brickrow`, `twoflat`, `postwarflat`, `ironfront` and `church` of Ironworks, `limestonehouse`,
`prewarflats`, `departmentstore`, `gothicoffice`, `ziggurat` and `greenglass` of Midtown, `workshop` and `garagerow` of
Metropolis Heights, and the walk-ups, slabs, newer flats, offices, banks, cinemas and shops among the common types
(`docs/long-day-histories.md`).

## Grand Central's materials and colours

1. **Copper** is the town's roof and its signature. It is green in five or six shades until 1955, and returns with zinc
   and brown copper from 1986. Houses from before the Cinder Law wear it too, on roofs renewed under it.
2. **Rough stone and red brick** belong to the railway money of 1885 to 1908. The stone is red-brown and tan, and the
   brick red and orange.
3. **Limestone and buff brick** come in with Terminal City. After 1908 stone is cream, and brick is mostly buff. In
   Terminal City until 1950 the palette has nothing else, so the quarter is the palest part of town.
4. **Concrete, metal and glass** came with the slabs from 1955. Metal now is green, slate and brown, to go with the
   roofs, and new glass is green-tinted.
5. **Trim** is maroon and bottle green on the old buildings, with cream stone.
