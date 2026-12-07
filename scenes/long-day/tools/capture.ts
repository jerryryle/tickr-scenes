// Pins start frames (make capture): for each named scenario, or every one in src/pinned.ts when
// none is named, it captures the moment its recipe names (tools/capture/moment.ts), takes a start
// frame there and writes it into src/pinned.ts with the seed, visits and clock it was taken with.
// A scenario pinned for the first time gives its recipe as JSON after its name.
// Args: [<name> [<recipe JSON>]]
import { PINNED } from "../src/pinned.ts";
import type { Pinned, FrameRecipe } from "../src/scenario.ts";
import { captureMoment, pinFrame } from "./capture/moment.ts";

const capProc = (globalThis as any).process, capFs = capProc.getBuiltinModule("node:fs");
const [capName, capRecipe] = capProc.argv.slice(2) as string[];
const capNames = capName ? [capName] : Object.keys(PINNED);
const capOut: Record<string, Pinned> = { ...PINNED };
for (const name of capNames) {
  const recipe: FrameRecipe | undefined = capRecipe ? JSON.parse(capRecipe) : PINNED[name]?.recipe;
  if (!recipe) { console.error(`capture: ${name} is not pinned yet: give its recipe, {"line": ..., "at": ...} or {"seed": ..., "at": ...}`); capProc.exit(2); }
  const m = captureMoment(recipe!, false), frame = pinFrame(m);
  capOut[name] = { recipe: recipe!, seed: m.seed, visits: { 0: m.visits[0], 1: m.visits[1] }, ...(m.clock ? { clock: m.clock } : {}), frame };
  console.log(`${name}: ${m.visits[0].city}, the moment ${m.into.toFixed(1)} s into the visit, framed at ${(frame.step / 10).toFixed(0)} s (${(frame.journey.length + frame.life.length) / 1000 | 0} KB, fingerprint ${frame.fingerprint})`);
}
const capText = capFs.readFileSync("src/pinned.ts", "utf8") as string;
const capHead = capText.slice(0, capText.indexOf("export const PINNED"));
capFs.writeFileSync("src/pinned.ts", capHead + "export const PINNED: Record<string, Pinned> = {\n" +
  Object.keys(capOut).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(capOut[k])},\n`).join("") + "};\n");
