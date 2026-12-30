// The board host: what the board decides before Long Day is built (src/longday.ts buildLongDay).
// It loads the world, designs and clay assets, resolves the journey's seed (seed 0 is a random journey, the preview's
// the day's), takes the day's clock and the first city's season from the board's clock, and logs the
// one line a board run logs.
import { setWorldBytes } from "./worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";
import { PACKED_DESIGNS } from "../build/world/designs-packed.ts";
import { PACKED_CLAY } from "../build/world/clay-packed.ts";
import { useClay } from "./clay.ts";
import { hasDesigns } from "./designs.ts";
import { useRows } from "./rows.ts";
import { hash2 } from "./rng.ts";
import { readConfig, settingsOff } from "./env.ts";
import { realSeason, startClock } from "./climate.ts";
import { buildLongDay } from "./longday.ts";

export default function createScene(inputs: SceneInputs): Scene {
  const { sys, env, assets } = inputs;
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (every city and road, packed: worlddata.ts)
  if (!hasDesigns()) useRows(PACKED_DESIGNS, assets[PACKED_DESIGNS.asset].bytes);   // (a debug build has them as they are written: designs.ts)
  useClay(assets[PACKED_CLAY.asset].bytes);   // (the clay town's models: clay.ts)
  const cfg = readConfig(env);
  // Seed 0 asks for a random journey: a new one every time the scene starts (nothing is saved or
  // resumed).
  const random = cfg.seed === 0;
  // The preview's random journey is the day's journey: the same on every reload.
  const today = new Date();
  const daySeed = Math.floor(hash2(today.getFullYear() * 1000 + today.getMonth() * 40 + today.getDate(), 7, 0, 0x5eed) * 2 ** 31) || 1;
  if (random) cfg.seed = sys.isPreview ? daySeed : ((Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0 || 1);
  // The one line logged, from which `make replay` reproduces any moment of the run: the journey,
  // where it starts (journey time = this + scene time), the board's local clock it starts at with
  // its UTC offset and time zone, whose hours the street life follows, and any setting off its
  // default.
  const c = startClock(), two = (n: number) => String(n).padStart(2, "0"), off = -c.getTimezoneOffset();
  const clockText = `${c.getFullYear()}-${two(c.getMonth() + 1)}-${two(c.getDate())}T${two(c.getHours())}:${two(c.getMinutes())}:${two(c.getSeconds())}` +
    `${off < 0 ? "-" : "+"}${two(Math.floor(Math.abs(off) / 60))}:${two(Math.abs(off) % 60)} ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
  const changed = settingsOff(cfg);
  sys.log(`Long Day: seed ${cfg.seed}, starting at journey time 0.0s, clock ${clockText}${Object.keys(changed).length ? `, settings ${JSON.stringify(changed)}` : ""}`);
  return buildLongDay(inputs, { cfg, wall0: c.getTime(), season: realSeason(), scenario: {}, base: 0, snapshots: sys.isPreview });
}
