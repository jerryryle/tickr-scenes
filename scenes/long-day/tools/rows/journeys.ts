// Hashes a 20-minute journey of the seed given: the truck's pose, its height and grade (truckLift, pathY) and what it
// is doing, each second, one hash per visit. It prints the hashes as JSON on one line, in the form tools/rows/draw.ts
// gives its buildings, which tools/rows/same.ts --journeys compares.
//
//   node journeys.mjs <seed>
import { readConfig } from "../../src/env.ts";
import { Journey } from "../../src/journey.ts";

{
  const proc = (globalThis as any).process, seed = Number(proc.argv[2]), { createHash } = proc.getBuiltinModule("node:crypto"), out: [string, number, string][] = [];
  const j = new Journey(readConfig({ seed } as unknown as SceneEnv), 0, "autumn"), MINUTES = 20, said: string[] = [];
  let city = -1, name = "";
  const flush = () => { if (name) out.push([name, said.length, createHash("sha1").update(said.join("\n")).digest("hex")]); said.length = 0; };
  for (let i = 0; i < MINUTES * 600; i++) {
    if (j.st.city !== city) { flush(); city = j.st.city; name = `visit ${city} ${j.plan.file?.id ?? j.plan.name}`; }
    j.step();
    if (i % 10 === 9) { const L = j.truckLift(); said.push([j.pose.x, j.pose.z, j.pose.h, L.y, L.grade, j.pathY(j.st.s), j.st.mode].join()); }
  }
  flush();
  proc.stdout.write(JSON.stringify(out) + "\n");
}
