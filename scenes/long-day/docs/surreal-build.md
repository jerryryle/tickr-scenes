# Building Otherwise (working file, deleted before the end)

Otherwise replaces Grand Central. It is a real catalogue city: a truck reaches it by any of five roads, makes ordinary
deliveries, and leaves by another road, in any season, weather and hour, for any seed.

## The design

1. **Quarters.** The town is a few dense quarters: three of the Rows (houses and shops), the Returns (downtown) and the
   Slackworks (industry). Bare plain lies between them. A quarter is an ordinary grid with ordinary streets, traffic, stops and
   people. Its strange buildings and happenings are recipes and life like any city's.
2. **Marvel streets.** Two one-way streets join each pair of neighbouring quarters, one each way, and nothing else does. Each
   belongs to one marvel (`MARVEL_IDS` in `src/city-surreal/marvels.ts`), so every drive between quarters goes through one. No traffic,
   no parked cars, no stops and no signals are on them.
3. **The clock.** On a marvel street the journey steps the marvel's clock `t` and takes the truck's place from `along(t)`. The truck is
   drawn where `pose(t)` says. The street's length and the length of the drive in the picture need not agree.
4. **The joins.** A marvel begins and ends as an ordinary street, with houses like its neighbours', and hands the camera over smoothly.
   While it is on it may hide the town (`MarvelTown`).
5. **Everything is a pure function** of the visit's seed and the clock, so scrubbing works.

## Rules for every builder

1. The user has taught us these. Things look as if they always were where they are. No seam shows and nothing gives a trick away before the
   camera moves. Nothing is seen to grow or shrink. There are no cuts. The truck drives fluidly and never stalls. Every camera move
   has a reason. Paving keeps one size. Reveals are dramatic. Nobody poses for the truck, and nobody ever stands astride its way.
   No house stands on a turntable. Walls, roofs, coats and trees are sober, and sky blue, cloud white and apple green belong only to impossible things.
2. What the user approved keeps its look and its movement exactly. A change that the move into the town forces is reported.
3. The code is the real thing: clear names, no `sv` prefixes, no prototype parameters, no unused variants. Files go in `src/city-surreal/`
   (code) and `src_world/designs/surreal/` (designs that `docs/building-tables.md` describes), and are named `surreal-<what>.ts` or `marvel-<id>.ts`.
   Top-level names are unique in the whole scene, because the flattener joins every module into one scope.
4. CLAUDE.md applies in full, its writing rules to comments too. Names of real artists appear nowhere.
5. A frame stays within 250,000 triangles and 200 draw calls with the truck, and a marvel aims for 150,000 and 80. A new shader program's first draw is slow on
   a board, so share materials (docs/board-performance.md).
6. Push your work to your own branch, `claude/otherwise-<part>`, cut from `claude/surrealist-grand-central-3674cb`. Open no pull request and merge
   nothing. Never publish a scene and never use a board. Commit messages, comments and files hold no personal names, addresses or links to sessions, because the
   repository is public. Touch only the files you own ("Who builds what"), and report any other change you need as a patch in your report.
7. Look at every render you make, critically, and fix what is wrong. Finish slow commands sooner by running independent parts at the same time, at most four renders at once.
8. Push early. Push whatever others wait for as soon as it works, and say so in the commit message. Fetch the other branches when you need their part, and
   copy the files you need into a scratch folder that you do not commit.

## Who builds what

| Branch | Part | Owns |
|---|---|---|
| `claude/otherwise-engine` | The journey on marvel streets, the runner, the viewer subject `marvel id=<id>`, and the arch | `src/journey.ts`, `route.ts`, `citygraph.ts`, `cityfile.ts`, `longday.ts`, `director.ts`, `traffic*.ts`, `life.ts`, `src/city-surreal/marvel-runner.ts`, `marvel-arch*.ts` |
| `claude/otherwise-town` | The street plan, the style, the theme, trades and goods, the catalogue, the five roads, and Grand Central's removal | `src/world*.ts`, `styles.ts`, `theme.ts`, `facilities.ts`, `cargo.ts`, `src/city-surreal/surreal-{style,city,theme}.ts`, `src_world/city-surreal/`, `src_world/roads/`, `tools/otherwisetown.ts`, the docs |
| `claude/otherwise-buildings` | Every building, ordinary and impossible | `src_world/designs/surreal/`, `src/kit/surreal.ts`, `src/city-surreal/surreal-walls.ts`, `surreal-moving.ts`, and the marvels' shared street kit `src/city-surreal/marvel-street.ts` |
| `claude/otherwise-life` | The townspeople, street scenes, happenings, planting and street furniture | `src/city-surreal/surreal-folk.ts`, `surreal-life*.ts`, `surreal-street.ts` |
| `claude/otherwise-geometry` | The marvels `pieces`, `sides`, `turning` and `longer` | `src/city-surreal/marvel-{pieces,sides,turning,longer}.ts` |
| `claude/otherwise-views` | The marvels `lying`, `sizes`, `bridge`, `wall`, `short`, `hidden`, `shade` and `hands` | `src/city-surreal/marvel-<id>.ts` for each |
| `claude/otherwise-plain` | The marvels `plain`, `sun`, `rolling` and `upright` | `src/city-surreal/marvel-<id>.ts` for each, `marvel-lens.ts`, `marvel-elephants.ts` |
| `claude/otherwise-deliveries` | The impossible kinds of stop, and the history | `src/chores.ts`, `src/crew*.ts`, `src/city-surreal/surreal-stops.ts`, `docs/histories/otherwise.md` |

The approved prototypes are in `tools/view/sv*.ts` and `tools/view/stilts.ts`, and in `prototype-source/`, whose README says how to run one. Both are deleted at the end.
