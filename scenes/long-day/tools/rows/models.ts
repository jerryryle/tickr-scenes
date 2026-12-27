// Hashes every cargo model (cargomodels.ts) and roadside attraction (src_world/designs/), and prints the hashes as JSON on
// one line, in the form tools/rows/draw.ts gives its buildings, which tools/rows/same.ts --models compares.
//
//   node models.mjs
//   (built without src_world/designs/all.ts it draws from the tables, whose asset is in the folder ROWS_DIR, or build/world)
import { PACKED_DESIGNS } from "../../build/world/designs-packed.ts";
import { CARGO_MODELS } from "../../src/cargomodels.ts";
import { attractionDesigns, hasDesigns } from "../../src/designs.ts";
import { Batch } from "../../src/geom.ts";
import { useRows } from "../../src/rows.ts";

{
  const proc = (globalThis as any).process, { createHash } = proc.getBuiltinModule("node:crypto"), out: [string, number, string][] = [];
  if (!hasDesigns()) useRows(PACKED_DESIGNS, new Uint8Array(proc.getBuiltinModule("node:fs").readFileSync(`${proc.env.ROWS_DIR ?? "build/world"}/${PACKED_DESIGNS.asset}`)));
  const own = (name: string, draw: (b: Batch) => void, rest: unknown = null) => {
    const b = new Batch() as any, h = createHash("sha1"); draw(b); for (const k of ["pos", "nrm", "col", "auxArr"]) h.update(new Uint8Array(b[k].slice(0, b.n * 3).buffer));
    h.update(JSON.stringify([rest, b.n, b.fine, b.bare, b.auxUsed])); out.push([name, b.mark(), h.digest("hex")]);
  };
  for (const [id, m] of Object.entries(CARGO_MODELS)) for (let v = 0; v < 12; v++) {
    const { build, loose, legs, ...rest } = m;
    own(`cargo ${id}`, (b) => build(b, 1, 2, 3, v), [rest, legs && { ...legs, color: legs.color(v) }]); own(`cargo ${id}`, (b) => build(b, 1, 2, 3, v, true));
    for (let k = 0; k < (loose?.n ?? 0); k++) own(`cargo ${id}`, (b) => loose!.build(b, k, v), loose!.at(k));
  }
  for (const A of attractionDesigns()) own(`attraction ${A.name}`, A.draw);
  proc.stdout.write(JSON.stringify(out) + "\n");
}
