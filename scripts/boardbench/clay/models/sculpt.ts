import { Pack, ready } from "../tool/pack";
import { buildings } from "./buildings";
import { buildings as east } from "./quarter-east";
import { buildings as slab } from "./quarter-slab";
import { buildings as west } from "./quarter-west";
import { buildings as wheel } from "./quarter-wheel";
import { buildings as goods } from "./goods";
import { buildings as streetMore } from "./street-more";
import { buildings as townEast } from "./town-east";
import { buildings as townWest } from "./town-west";
import { buildings as townWorks } from "./town-works";
import { movers } from "./movers";
import { ground, street } from "./street";
import { traffic } from "./traffic";
import { lorryBars } from "./truck-strips";
import { buildings as trucks } from "./truck-thumb";

await ready;
const pack = new Pack();
for (const [name, build] of Object.entries({ ...buildings, ...wheel, ...slab, ...east, ...west, ...townEast, ...townWest, ...townWorks, ...street, ...streetMore, ...goods, ...trucks })) pack.add(name, build());
for (const name of ["road", "pavement", "kerb"] as const) pack.meshes(name, "street", [ground(name, 0), ground(name, 1)]);
for (const [name, build] of Object.entries({ ...movers, ...traffic, lorryBars })) {
  const { body, parts, share = {} } = build();
  pack.add(name, body);
  for (const [part, sculpt] of Object.entries(parts)) pack.add(`${name}.${part}`, sculpt());
  for (const [part, of] of Object.entries(share)) pack.same(`${name}.${part}`, `${name}.${of}`);
}
pack.save(process.argv[2]);
