// Willow Creek's dressing script (make dress CITY=mainstreet-willow-creek): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("mainstreet-willow-creek");
D.write();
