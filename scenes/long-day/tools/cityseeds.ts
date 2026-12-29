// Prints a Markdown table of journey seeds that start in each catalogue city, for each season.
//
//   make cityseeds [SEEDS=3]
//
// The seed alone decides the first city (visits.ts firstVisit), and the board's clock alone decides
// its season (climate.ts realSeason), so a seed starts in its city whatever the season. The seed
// and the season together decide the weather, so each season's column gives seeds of its own, each
// with its weather: the lowest seed for each kind of weather first, then the next lowest seeds. In
// winter a seed also decides whether snow lies on the ground.
// Args: how many seeds to give for each city and season (default 3).
import { cityClimate } from "../src/climate.ts";
import type { Season } from "../src/climate.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { visitOf } from "../src/visits.ts";
import { catalogue } from "../src/world.ts";

const csProc = (globalThis as any).process, csCount = Number(csProc.argv[2] ?? 3);
if (!Number.isInteger(csCount) || csCount < 1) { console.error("usage: make cityseeds [SEEDS=<a whole number, 1 or more>]"); csProc.exit(2); }
// (The months are climate.ts seasonAt's.)
const CS_SEASONS: [Season, string][] = [["winter", "Winter (Dec-Feb)"], ["spring", "Spring (Mar-May)"], ["summer", "Summer (Jun-Aug)"], ["autumn", "Autumn (Sep-Nov)"]];

// The seeds from 1 up, by the city they start in, until every city has enough to choose from.
const csPool = Math.max(40, csCount), csSeeds = new Map<string, number[]>(catalogue().map((F) => [F.id, []]));
for (let seed = 1, short = csSeeds.size; short > 0; seed++) {
  const of = csSeeds.get(visitOf(seed, 0).city.id)!;
  of.push(seed);
  if (of.length === csPool) short--;
}

console.log(`| City | ${CS_SEASONS.map(([, title]) => title).join(" | ")} |`);
console.log(`| --- |${" --- |".repeat(CS_SEASONS.length)}`);
for (const F of catalogue()) {
  const style = cityStyleOf(F);
  const cells = CS_SEASONS.map(([season]) => {
    const all = csSeeds.get(F.id)!.map((seed) => {
      const c = cityClimate(seed, 0, style, season);
      return { seed, weather: c.snowCover && c.weather !== "snow" ? `${c.weather}, snow on ground` : c.weather };
    });
    const first = all.filter((s, i) => all.findIndex((o) => o.weather === s.weather) === i);
    return [...first, ...all.filter((s) => !first.includes(s))].slice(0, csCount).map((s) => `\`${s.seed}\` ${s.weather}`).join("<br>");
  });
  console.log(`| ${F.name} (\`${F.id}\`) | ${cells.join(" | ")} |`);
}
