# Clay prototype: the contract between the models and the scene

The prototype answers one question: can a board draw a claymation city for Long Day at 30 fps, and
in which version of the look? It is an evaluation, not a city, and nothing in `scenes/` changes.

## Units

The whole prototype is in clay units. 1 unit is 5 m of Long Day. y is up. A
model's origin is on the ground at the middle of its footprint, and its front faces +z.

## The pack

`models/sculpt.ts` runs in Node at build time and writes `build/claypack.bin` and
`build/claypack.json`. The scene never sculpts.

`claypack.json` is `{ "models": { "<name>": { "size": [x, y, z], "tags": [...], "lods": [L0, L1] } } }`.
L0 is the near model and L1 the far one. Each lod is `{ verts, tris, scale, pos, nrm, col, idx }`, where the
last four are byte offsets into the bin, each a multiple of 4:

- `pos`: Int16 x 4 a vertex, the fourth 0. A coordinate is its share of 32767, times the lod's `scale`, in clay units.
- `nrm`: Int8 x 4 a vertex, normalized, the fourth 0.
- `col`: Uint8 x 4 a vertex, normalized. RGB is linear light, not sRGB: the base colour times the baked
  occlusion. A is 0, or 255 on what glows at night (window panes, lamp heads, headlights).
- `idx`: Uint16 x 3 a triangle.

A tag is one of `building`, `landmark`, `street` (furniture and trees), `vehicle`, `person`. Moving
parts are separate models named `<parent>.<part>` with their pivot at the origin, and the parent's
entry has `parts: { "<part>": [x, y, z] }` for where each goes.

## Files

- The sculpting tool: `scripts/boardbench/clay/tool/`.
- Models: `scripts/boardbench/clay/models/`.
- Scene, materials, build script, timing cases: everything else in `scripts/boardbench/clay/`.
