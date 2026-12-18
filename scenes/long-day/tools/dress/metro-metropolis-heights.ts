// Metropolis Heights's dressing script (make dress CITY=metro-metropolis-heights): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("metro-metropolis-heights");
D.write();
