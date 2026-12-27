# The street buildings' tables

The scene ships its street buildings as data. Each building design is written as TypeScript in
`src/street*.ts`, and the build turns it into a table of numbers in an asset. tickr saves at most
8 MB of a scene's source. With the designs in it and only comments and spare spaces taken out, Long
Day's source is about 10.5 MB. With the designs in tables it is 6.3 MB, and their asset is 1.7 MB.

Nothing in the asset is ever compiled. A table holds numbers that pick from fixed lists in the
scene, and the reader (`src/rows.ts`) turns each into one of its own functions.

## What is a table and what is code

1. A **drawer** is the function that draws one design. A table of building types in a street file
   names it, or a city's own drawing file calls it.
2. The **kit** is everything that more than one drawer uses: walls, windows, doors, roofs, signs. It
   stays in the scene as code, and a table refers to a kit function by its place in a list.
3. A function or a constant that only one drawer uses goes into the table with it.

A table therefore records which kit functions a design calls, with what measurements, colours and
choices. A design depends on its lot, its height and its random stream, so its measurements are often
formulas, and a table holds a formula as rows too. The buildings are not stored as triangles.

## The build

`tools/rows/build.ts` is the last step of `make` (`FINISH` in the Makefile). It takes the flattened
scene and does three things.

1. It finds the drawers, and what goes into the tables with them.
2. It writes each as rows (`tools/rows/encode.ts`), in one table for each street file. Each piece of a
   design's code becomes the row that does the same. The rows' codes are in `src/rowcodes.ts`. The tables
   are compressed one by one into `build/world/designs_<hash>`, named after its contents as the world
   asset is.
3. It writes what is left of the scene without types, comments or spare spaces, its names kept, and
   fills in the lists at the head of `src/rows.ts`.

A drawer that the rows have no form for stays in the scene as code and draws as it always did.
`ROWS_LOG=<file>` in front of the command writes which stayed and why. The build prints how many
moved and how large the source is.

The tests, the tools and `make debug` run the designs as they are written, with no tables.
`FINISHED=1` gives `make shot` the finished form: `make shot FINISHED=1 RUN='...'`.

## The reader

A table is unpacked when the first building from its street file is drawn, and a design is read when
the first building of it is. Both are kept until the scene moves to another city (`forgetRows`).

A table can reach only what the scene lists for it: fields (`ROW_FIELDS`), methods
(`ROW_METHODS`), the kit (`ROW_KIT`) and `Math` (`ROW_MATH`). The names that lead to JavaScript's
compiler or to a shared prototype are barred (`ROW_BARRED`). The build refuses a table that would
name one, and the reader refuses one that a table makes up as it runs. No code sets a field or
starts a loop without a limit. A design changes a record through `rowSet` and `rowBump`, which check the
name they are given.

The reader is a small interpreter, and the rows are its instructions. It turns a design into
functions once, and drawing runs those, so a design costs more to draw from a table than as code. The
functions that buildings call most therefore stay in the kit. The set of codes is kept to what many
designs use.

## Writing a design

A design is written as ordinary code, in the part of the language the rows have codes for. That leaves
out text patterns (`/x/`), `new`, classes, `switch`, `try` and a chain that goes on after `?.`.
`tools/rows/encode.ts` gives the reason for each thing it refuses.

`make run TEST=rows ARGS=<city id>` draws every street building of a city both ways and names any type
that differs. `node tools/rows/faults.ts <city id>` then names the function whose table draws something
else than its code, which is a fault in the rows.
