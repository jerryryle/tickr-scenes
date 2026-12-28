# The designs' tables

The scene draws most of what stands still from data: its buildings, its cities' dressings, its themed cities, its
cargo and what lines the country roads. Each design is written as TypeScript in `src_world/designs/`, and the packer
turns it into a table of numbers in an asset beside the packed world. tickr saves at most 8 MB of a scene's source, and the designs as code would take Long Day past
that. `node tools/rows/size.ts` prints what each part of the source takes.

Nothing in the asset is ever compiled. A table holds numbers that pick from fixed lists in the
scene, and the reader (`src/rows.ts`) turns each into one of its own functions.

## Where things are

The folder a function is in decides whether it is data or code.

1. `src_world/designs/<style>/` holds a style's **designs**: the functions that draw its types of
   building, the helpers and constants that only they use, and each type's facts (its years, sizes,
   materials and entrances). All that a drawer reaches in this folder goes into the asset.
2. `src_world/designs/dress/<city id>.ts` holds a city's **dressing**: its own kinds of recipe, lamp, skyline,
   landmarks and movers ([long-day-cities.md](long-day-cities.md), "A city's own dressing"). What it needs as code
   is in `src/city-<style>/<name>-dress.ts`.
3. `src_world/designs/themes/` holds what the five **themed cities** draw: each theme's builder hooks
   (`<theme>-build.ts`, typed in `src/themebuild.ts`), its town's buildings and street furniture, the parts of
   its landmark that stand still, and the rigid parts of its vehicles (`<theme>-vehicles.ts`), whose poses are code
   because they run every frame. A file here and the file of the same name in `src/city-<theme>/` are the data
   and the code of one thing (the whimsy's vehicles have their code in `src/whimsyvehicles.ts`).
4. `src_world/designs/shared/` holds what every city draws by the kind of its recipe (the districts' buildings, the
   yards, a boulevard, an arts quarter and the strip's gateways), the plain warehouse, and what stands by the
   country roads (`roadside.ts` lists those).
5. `src_world/designs/goods.ts` holds the cargo's models, and `src_world/designs/attractions.ts` the roadside
   attractions. `src/cargomodels.ts` and `src/countryworld.ts` ask for them.
6. `src/kit/` holds the **kit**, the drawing functions that stay in the scene as code because buildings
   call them often. A file named after a style is that style's kit. `kit.ts`, `house.ts`, `shop.ts`,
   `tower.ts` and `hill.ts` serve every style, and `dress.ts` serves the dressings.
7. The rest of `src/` never imports a design. It asks `src/designs.ts` for a drawer by the name of its
   type, and for a dressing by its city's id.

`src_world/designs/all.ts` lists every table of types. A table is a constant named `<NAME>_TYPES`, and
each entry gives its drawer as `draw`. The hill towns' houses are types too, with `kinds` in place of
the facts. A dressing is a constant named `<PREFIX>_DRESS`, and it is packed whole. A theme's hooks are a constant
named `<NAME>_BUILD`. The goods, the attractions, the shared pieces, and a theme's landmark and vehicles are constants
named `<NAME>_SET`. Both kinds are packed whole too.

A design's measurements are often formulas, since a design depends on its lot, its height and its random
stream. A table holds a formula as rows too. The buildings are not stored as triangles.

## The packer

`tools/rows/designs.ts` packs the designs. `tools/pack.ts` runs it before every build, and it does
nothing when no design has changed. It takes four steps.

1. It reads every design file and starts from the drawers in the tables of types.
2. It follows what each uses. A name from the designs folder is packed too. A name imported from `src/`
   becomes a place in the kit list.
3. It writes each as rows (`tools/rows/encode.ts`), in one table for each file. Each piece of a design's
   code becomes the row that does the same. The rows' codes are in `src/rowcodes.ts`. The tables are
   compressed one by one into `build/world/designs_<hash>`, named after its contents as the world
   asset is.
4. It writes `build/world/designs-packed.ts`, which holds the asset's name, where each table lies in it,
   each type's design number, and the lists that the numbers in the tables pick from.

A design that the rows have no form for fails the build, and the message gives its file, line and reason.
The scene's last build step (`tools/finish.ts`, `FINISH` in the Makefile) also fails if a module of the
scene imports a design.

The tests, the tools and `make debug` draw with the designs as they are written. Those builds load
`src_world/designs/all.ts` before their entry (`FIRST` in the Makefile), and it registers the drawers with
`src/designs.ts`. `FINISHED=1` leaves it out, so that `make shot` draws from the tables as the scene does:
`make shot FINISHED=1 RUN='...'`.

## The reader

A table is unpacked when the first building from its file is drawn, and a design is read when the first
building of it is. Both are kept until the scene moves to another city (`forgetRows`).

A table can reach only what `designs-packed.ts` lists for it (fields, methods and the kit) and `Math`
(`ROW_MATH`). The names that lead to JavaScript's compiler or to a shared prototype are barred
(`ROW_BARRED`). The packer refuses a table that would name one, and the reader refuses one that a table
makes up as it runs. No code sets a field or starts a loop without a limit. A design changes a record
through `rowSet` and `rowBump`, which check the name they are given.

The reader is a small interpreter, and the rows are its instructions. It turns a design into functions
once, and drawing runs those, so a function costs more to run from a table than as code. The set of
codes is kept to what many designs use.

## Writing a design

A design is written as ordinary code, in the part of the language the rows have codes for. That leaves
out text patterns (`/x/`), `new`, classes, enums, `var`, `switch`, `try`, `do` and a chain that goes on after `?.`.
The packer stops the build at each thing it has no row for, with the file, the line and the reason
(`tools/rows/encode.ts`). A design file holds only imports, types, functions and constants, and any other
statement at its top level stops the build too. A function that needs one of those things goes in the kit.

1. Put the drawers of a new city's buildings in `src_world/designs/<style>/`, with a table of types, and
   add the table to `all.ts`. Two types cannot share a name.
2. Put a helper in the same folder. Move it to `src/kit/<style>.ts` when buildings call it often: about
   once every two buildings in any city is a fair guide. A function or constant that a kit function uses
   has to be in the kit as well.
3. No two functions or constants share a name, in any design or module of the scene, because the modules
   are joined in one scope.
4. Write a new city's dressing in `src_world/designs/dress/<city id>.ts` and add it to `all.ts`. A mover's pose runs
   every frame, so it is code. So is a helper that the city's tiles call four times or more each on average.
   Both go in `src/city-<style>/<name>-dress.ts`.
5. Draw the city's street buildings, chunks and dressing both ways with `make run TEST=rows ARGS=<city id>`,
   which names whatever differs.

An error from a table begins with `design <number>`. `build/world/designs-names.ts` lists the numbers, with the
name, file and line of each design. The packer writes it beside the asset, and the numbers are those of that build.

`node tools/rows/times.ts` compares how long two builds take to draw each city, and a city should stay
under 1.6 times what its designs took as code. `make same` (`tools/rows/same.ts`) compares a hash of every building
with those of another commit, with `--chunks` of every chunk, landmark, mover and skyline, or with `--models` of every cargo model, themed vehicle
and roadside piece, which shows that a change to the kit or the packer moved nothing.
