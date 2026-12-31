# Otherwise's buildings

Every building type of Otherwise is a design in `src_world/designs/surreal/`, and a city's contents can place it on any lot of the size given here,
facing any street. The names and the reasons for the buildings are in "Otherwise's buildings" in [histories/otherwise.md](histories/otherwise.md).
[building-tables.md](building-tables.md) says how a design reaches the scene.

## How a lot is filled

A type is placed as in every other city, by a `Building` record (`src/streetbuild.ts`). These fields change how one looks here:

1. `wall` is the colour of its walls, from the sober paints of the town (`src/kit/surreal.ts` `SURREAL_INK`). `mat` is `brick` or `stucco` for the Rows
   and the Slackworks, and `stone` for the Returns.
2. `trim` is the colour of its cornices and frames, `accent` that of its door and shutters, and `roof` that of its slates.
3. `model` picks its variant: its windows' panes, shutters and sills, its dormers, its chimneys and, in a shed, the shape of its roof.
4. `floors` is its number of storeys, within the range of its type. A type with one number has no other.
5. `door` is where its door is along the front. `entry` is its entrance, from the ones that the type allows.
6. `flank` says what is at each side. A wall by a `party` neighbour is left bare, and one by a `gap` or a `street` has its windows.
7. `done` may hold `yard`, which leaves out what is seen from the street alone, for a building that shows only its back.

Lots are given in metres, as the width along the street and then the depth. A type marked "corner" stands only where two streets meet, and one marked
"corner or row" stands anywhere. The crew deliver to a type with a real door. The others say why they take no delivery.

## The Rows

| Type | What it is | Lot | Storeys | Where | Deliveries |
|---|---|---|---|---|---|
| `plainterrace` | It is a flat-fronted terrace house. | 5.4 to 7.6 by 9 to 10 | 2 to 4 | row | It has a door in a recess or up a step. |
| `cornerterrace` | It is the same house with two fronts and a hipped roof. | 8.4 to 10.6 by 9 to 11 | 2 to 3 | corner | It has a door in a recess or up a step. |
| `lowhouse` | It is a small house under a deep roof. | 5.4 to 7.4 by 8 to 10 | 2 | row | It has a door in a recess or up a step. |
| `leadmansard` | It is a house with its top storey in a lead mansard. | 5.8 to 8 by 9 to 10 | 2 to 3 | row | It has a door in a recess or up a step. |
| `orielhouse` | It is a house with a tall bay under a lead cap. | 6 to 7.6 by 9 to 10 | 3 to 4 | row | It has a door in a recess or up a step. |
| `crowstepgable` | It is a narrow house with a stepped gable. | 5.6 to 7.4 by 9 to 10 | 2 to 3 | row | It has a door in a recess or up a step. |
| `tallhouse` | It is the narrowest house, with a flat parapet. | 5 to 6 by 9 to 10 | 3 to 4 | row | It has a door in a recess or up a step. |
| `plaincornershop` | It is a corner shop with rooms over it. | 8.8 to 10.6 by 9 to 11 | 2 to 3 | corner | It has a shop door in a shallow recess. |
| `rowflats` | It is a house of flats behind the front of a pair of terrace houses. | 9.6 to 14 by 9 to 11 | 3 to 4 | row | It has a door in a recess in the middle. |
| `backrow` | It is the plain back of a row, for the inside of a block. | 5 to 8 by 8 to 10 | 2 to 3 | inside a block | It has none, since no street reaches it. |
| `skygap` | A gap in the row, in the shape of a house, is filled with noon sky. | 5.4 to 7.5 by 9 to 10 | 2 to 3 | row | It takes none, since nobody is there. |
| `skydoor` | A house's front door stands open on noon sky. | 5.4 to 7.5 by 9 to 10 | 2 to 3 | row | It takes none, since there is no floor behind the door. |
| `noonwindows` | Three windows of a house show noon sky. | 5.4 to 7.5 by 9 to 10 | 2 to 3 | row | It has a door in a recess or up a step. |
| `appleshop` | A corner shop is filled by one green apple. | 8.8 to 10.6 by 9 to 11 | 2 | corner | It takes none, since there is no room left inside. |
| `combhouse` | A comb stands among the houses. | 5.4 to 7.5 by 9 to 10 | 3 | row | It takes none, since it is a comb. |
| `shavingbrush` | A shaving brush stands among the houses. | 5.4 to 7.5 by 9 to 10 | 3 | row | It takes none, since it is a brush. |
| `cloudglass` | A drinking glass as tall as a house holds a cloud. | 5.4 to 7.5 by 9 to 10 | 3 | row | It takes none, since it is a glass. |
| `drawerhouse` | A house has drawers for its upper storeys. | 5.4 to 7.5 by 9 to 10 | 3 | row | It has a door in a recess or up a step. |
| `raisedroof` | A house's roof lifts to whoever passes. | 5.4 to 7.5 by 9 to 10 | 2 | row | It has a door in a recess or up a step. |
| `curtainhouse` | A house has a front of stage curtains, which open and close. | 5.4 to 7.5 by 9 to 10 | 3 | row | It takes none, since its door is behind the curtain. |
| `cubesmoke` | The chimney of a house smokes in cubes. | 5.4 to 7.5 by 9 to 10 | 2 to 3 | row | It has a door in a recess or up a step. |
| `hangingboulder` | A boulder with a house on it hangs over the crossing by a corner house. | 8.4 to 10.6 by 9 to 11 | 2 | corner | It is the corner house's own door. |
| `enginehouse` | A locomotive comes out of a fireplace on the first floor, behind a wide window. | 5.8 to 7.5 by 9 to 10 | 3 | row | It has a door in a recess or up a step. |
| `stairhall` | A low hall has the endless stair round its roof, with ten walkers. | 16.4 to 18 by 16.4 to 18 | 1 | corner or row | It takes none, since its doors are for the walkers. |

## The Returns

| Type | What it is | Lot | Storeys | Where | Deliveries |
|---|---|---|---|---|---|
| `limeoffice` | It is an office of pale limestone over an arcade. | 9 to 15 by 11 to 15 | 5 to 9 | corner or row | It has a door in the arcade's middle bay. |
| `bronzeoffice` | It is an office of bronze panels and grey glass between stone piers, over an arcade. | 9 to 15 by 11 to 15 | 5 to 9 | corner or row | It has a door in the arcade's middle bay. |
| `gravityhall` | It is the house of three gravities, an open hall with stairs on three floors at right angles. | 15.4 to 17 by 11 to 15 | 5 | row | It takes none, since it could not be agreed which floor to use. |
| `upsideoffice` | An office hangs from its own pavement and stands on its chimney pots. | 12.5 to 14 by 11 to 15 | 5 | row | It takes none, since its door is at the top. |
| `turnedoffice` | A block lies on its side over an arcade. | 15 to 16.5 by 11 to 15 | 5 | row | It has a door in the arcade. |
| `stairoffice` | An office has a front that is all stairs, with clerks on both sides of each flight. | 15 to 16.5 by 11 to 15 | 6 | row | It takes none, since the stair does not pass a door. |
| `gapoffice` | An office has lost its middle storeys, and those over the gap stay where they are. | 14 to 15.5 by 11 to 15 | 8 | row | It has a door in its lowest storey. |
| `turningtower` | The storeys of a tower turn, each with its own front door. | 17 to 18.5 by 15 to 18 | 7 | row | It takes none, since no door is at the street for long. |
| `cubefront` | A front of stacked cubes stands out, and is then found to go in. | 8.2 to 9.2 by 11 to 15 | 6 | row | It has a door in its lowest storey. |
| `cornerstander` | An office stands on one corner. | 14 to 15.5 by 14 to 16 | 6 | row | It takes none, since its door is off the ground. |
| `airingtower` | A tower comes apart into balls and blocks and closes again. | 12 to 14 by 12 to 15 | 6 | row | It takes none while it is aired. |
| `nestedarch` | An arch stands in its own doorway, over and over, and men come out of the smallest. | 16 to 17.5 by 11 to 15 | 6 | row | It takes none, since its door is too small for a parcel. |
| `liftoffice` | Lift cars go up one side of an office, over the top, and come down the other upside down. | 13 to 14.5 by 11 to 15 | 6 | row | It has a door in its lowest storey. |
| `roadgateway` | A gateway over the road has a beam that passes behind itself. | 6 to 8 by 6 to 10 | 4 | row, both sides | It takes none, since it is a gateway. |
| `mirrormill` | A mill feeds its own wheel. | 15 to 18 by 12 to 15 | 4 | row | It has a door in its lowest storey. |

## The Slackworks

| Type | What it is | Lot | Storeys | Where | Deliveries |
|---|---|---|---|---|---|
| `plainshed` | It is a works shed of brick or boards, with a gabled, a sawtooth or a bowed roof. | 10 to 26 by 10 to 18 | 1 to 2 | corner or row | It has a door beside its loading doors. |
| `plainstore` | It is a brick store with a hoist over its loading doors. | 10 to 18 by 10 to 15 | 2 to 3 | corner or row | It has a door beside its loading doors. |
| `clothstore` | A warehouse hangs like heavy cloth over three great crutches. | 21 to 23 by 11 to 14 | 2 | row | It has a door in its hanging front. |
| `limpworks` | A works has a limp chimney, which hangs down its front and still smokes. | 20 to 22 by 12 to 15 | 2 | row | It has a door in its front. |
| `meltinghouse` | A counting house melts over the kerb. | 11 to 12.2 by 10 to 13 | 2 | row | It takes none, since its door has run. |
| `timekeeper` | A timekeeper's office has two clocks hung out over its parapet. | 11.5 to 13 by 9.5 to 13 | 2 | row | It has a door in its front. |
| `loafbakery` | A bakery works is cut like a loaf, with noon sky for its crumb. | 26 to 28 by 12 to 15 | 2 | row | It has a door in its front. |
| `cheststore` | A store is a chest of drawers with a bed, an apple and a cloud in it. | 9.8 to 11 by 10 to 13 | 3 | row | It takes none, since its door is a drawer. |
| `egggasholder` | A gasholder is an egg, which opens. | 15 to 17 by 15 to 18 | 3 | row | It takes none, since it holds gas. |
| `wornhouse` | A house has a hole worn through it, with an evening in the hole. | 11 to 12.2 by 11 to 13 | 3 | row | It has a door beside the hole. |
| `proppedfront` | A front stands on raking timbers with nothing behind it, and its door is in use. | 14 to 15.5 by 11 to 14 | 2 | row | It takes none, since there is nowhere to put a parcel down. |
| `brickhouse` | A house loses its gable a brick at a time, in a line to the horizon. | 13 to 14.5 by 11 to 14 | 2 | corner or row | It has a door in the part that is left. |

## What is not built as a type

1. The arch on a lane that draws away as it is approached is left out. It existed only among the moving houses that the marvels replace.
2. The paving stones that turn into birds are street life, and belong to the branch that builds the life of the street.

## The street of the Rows

`src/city-surreal/marvel-street.ts` draws a stretch of the Rows for a marvel, and its trees, lamps and paving are the town's own. Its note at the top shows how to
call it. The town draws its ground and its walls with the materials in `src/city-surreal/surreal-walls.ts`, and lays its paving by the tags there.

## What other files need

These lines are outside the files that this part owns.

1. `src_world/designs/all.ts` needs no change while `houses.ts` lists every type as `SVHO_TYPES`. When the prototypes in `tools/view/sv*.ts` are deleted, `houses.ts` goes
   with them, and `all.ts` lists the tables of `rows.ts`, `returns.ts`, `slackworks.ts` and the files of impossible buildings in its place.
2. `src/city.ts` takes the moving parts out of a block with `plMovingMesh(solid)`, which is Overpost's. For this town it calls `surrealMovingMesh(solid)`
   (`src/city-surreal/surreal-moving.ts`) in its place: `plan.style.theme?.id === "surreal" ? surrealMovingMesh(solid) : plMovingMesh(solid)`. Overpost's shader reads
   Otherwise's parts as its own and stretches them across the sky.
3. `src_world/designs/themes/surreal-build.ts` gives `chunkMaterials(lamp) { return surrealMaterials(lamp); }`, and the town draws its trees and lamps with
   `drawStreetTree` and `drawStreetLamp`. Its `paving` tags are `SURREAL_SETTS` and `SURREAL_FLAGS`.
4. `src/longday.ts` passes `...surrealFacades()` to `setFacadeAtlas` with the other walls, on the first frame. Its `readyItems` lists `surrealMovingSample()` and a
   `materialSpeck` each of `surrealGround()` and `surrealWalls()` for the theme `surreal`, so that their programs are ready before the town is reached.
