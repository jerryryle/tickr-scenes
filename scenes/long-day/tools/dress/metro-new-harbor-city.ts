// New Harbor City's dressing script (make dress CITY=metro-new-harbor-city): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("metro-new-harbor-city");
D.write();
