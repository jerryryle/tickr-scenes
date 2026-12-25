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

1. It finds the drawers and rewrites each so that no name's value ever changes
   (`tools/rows/close.ts`). A `while` becomes a loop with a limit, and a name set in one branch
   becomes a choice between two values. The head of that file lists every rewrite.
2. It writes each as rows (`tools/rows/encode.ts`), in one table for each street file. The rows'
   codes are in `src/rowcodes.ts`. The tables are compressed one by one into
   `build/world/designs_<hash>`, named after its contents as the world asset is.
3. It writes what is left of the scene without types, comments or spare spaces, its names kept, and
   fills in the lists at the head of `src/rows.ts`.

A drawer that the rewrite has no form for stays in the scene as code and draws as it always did.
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
starts a loop without a limit. A design changes a kit record through `rowSet`, `rowBump`,
`rowAdd` and `rowWith`, which check the name they are given.

## Writing a design

A design is written as ordinary code, and nothing about it needs to change for the tables. `make run
TEST=rows ARGS=<city id>` draws every street building of a city both ways and names any type that
differs. A type differs when its drawer changes a record after handing it to a kit function that
keeps it, because the rewrite makes a new record in place of changing the old one. Such a drawer
either makes the record whole before handing it over or is named in `KEPT_AS_CODE` in
`tools/rows/build.ts`.
