# Kneadham's clay models

This folder holds the clay models of Kneadham and the tool that sculpts them. `tools/claypack.ts` runs it before a
build, whenever a file here has changed, and packs the models into the asset `clay_<hash>`. The board only draws the
finished meshes. How the scene places and draws them is in `docs/long-day-cities.md`, "Kneadham, the clay town".

1. `tool/` is the sculpting tool. `shapes.ts` makes the shapes, `melt.ts` the ones that flow together, and `field.ts` holds
   the arithmetic they share. `model.ts` bakes a model from its shapes, and `pack.ts` writes the pack and describes its format.
2. `models/` holds the models. `sculpt.ts` lists the files that go into the pack, `kit.ts` has the parts that buildings share, and
   `palette.ts` has the colours.

A model is in clay units, of 5 m each. y is up, the origin is on the ground in the middle of the footprint, and the front faces +z.

## Looking at the models

These scripts draw the models on the Mac with a small renderer of their own (`models/sheet.ts`), into `build/clay/` of the scene.
A face seen from behind is drawn in magenta, since it marks a hole or a flipped triangle.

```bash
scenes/long-day/src_clay/models/build.sh                  # every model, on contact sheets
scenes/long-day/src_clay/models/build.sh sheet bakery     # one model large, from the last pack
scenes/long-day/src_clay/models/try.sh quarter-east       # the buildings of one file alone, into build/clay/try/
scenes/long-day/src_clay/models/streets.sh streets.png    # a street of each quarter by day and night, after build.sh (needs ImageMagick)
```
