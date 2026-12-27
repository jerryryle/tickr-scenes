// The cities' own dressings (docs/long-day-cities.md, "A city's own dressing"): every city in the
// registries is a catalogue city, and each of the registries has it; its own recipe kinds start with
// its prefix, have fields and a drawer, and no two cities share a prefix; a look changes nothing that
// the layout is drawn from; and a city with no look keeps its style's every value.
import { CITY_DRESSES } from "../src_world/designs/all.ts";
import { cityStyleOf, OWN_CITIES } from "../src/citylooks.ts";
import { FIELDS } from "../src/contents.ts";
import { FACADE_ROWS, FACADE_TILE, PANEL_CITIES, PANEL_COLS, PANEL_ROWS } from "../src/facadetiles.ts";
import { STYLES } from "../src/styles.ts";
import type { CityStyle } from "../src/styles.ts";
import { catalogue } from "../src/world.ts";

{
  const errs: string[] = [], ids = Object.keys(OWN_CITIES), seen = new Set<string>();
  const LAYOUT: (keyof CityStyle)[] = ["id", "names", "core", "towerScale", "maxShopFloors", "industrial", "houses", "billboards", "ghostSigns", "elevated", "cableCar", "cranes", "rail", "townSquare", "theme", "layouts"];
  if ([...ids].sort().join() !== Object.keys(CITY_DRESSES).sort().join()) errs.push("citylooks.ts and src_world/designs/all.ts list different cities");
  // (A city that paints no panel has no cell: `panelTile` only takes a city that has one.)
  const panels: readonly string[] = PANEL_CITIES, cells = ids.filter((id) => panels.includes(id));
  if (cells.join() !== panels.join()) errs.push("facadetiles.ts PANEL_CITIES lists a city with no dressing, or is not in citylooks.ts' order");
  if (PANEL_CITIES.length > PANEL_COLS * PANEL_ROWS || FACADE_ROWS * FACADE_TILE > 4096) errs.push(`the facade atlas is ${FACADE_ROWS * FACADE_TILE} px tall for ${PANEL_CITIES.length} panels`);
  for (const F of catalogue()) {
    const own = OWN_CITIES[F.id], base = STYLES[F.style], style = cityStyleOf(F);
    if (!own) { if (style !== base) errs.push(`${F.id}: no dressing of its own, yet not its style's object`); continue; }
    for (const k of LAYOUT) if (style[k] !== base[k]) errs.push(`${F.id}: its look changes ${k}`);
    if (style.city !== F.id || cityStyleOf(F) !== style) errs.push(`${F.id}: its style is not its own`);
    if (!Object.keys(own.look).length) { const { city: _c, ...rest } = style; if (JSON.stringify(rest) !== JSON.stringify(base)) errs.push(`${F.id}: no look, yet its style differs`); }
  }
  for (const id of ids) {
    const { prefix, fields, look } = OWN_CITIES[id], D = CITY_DRESSES[id];
    if (!catalogue().some((F) => F.id === id)) errs.push(`${id} is no catalogue city`);
    if (seen.has(prefix)) errs.push(`${id}: prefix ${prefix} is another city's`);
    seen.add(prefix);
    for (const k of new Set([...Object.keys(fields), ...Object.keys(D?.draws ?? {})])) {
      if (!new RegExp(`^${prefix}[A-Z]`).test(k)) errs.push(`${id}: ${k} does not start with ${prefix} and a capital`);
      if (!fields[k]) errs.push(`${id}: ${k} has a drawer and no fields`);
      if (!D?.draws[k]) errs.push(`${id}: ${k} has fields and no drawer`);
    }
    for (const k of Object.keys(FIELDS)) if (!fields[k] && new RegExp(`^${prefix}[A-Z]`).test(k)) errs.push(`${id}: ${k} is another's kind under its prefix`);
    if (look.trees?.kinds && !look.trees.kinds.length) errs.push(`${id}: no kind of tree`);
  }
  if (errs.length) { console.log(`FAIL citydress: ${errs.length}\n  ${errs.slice(0, 20).join("\n  ")}`); (globalThis as any).process.exit(1); }
  console.log(`citydress: ok (${ids.length} cities)`);
}
