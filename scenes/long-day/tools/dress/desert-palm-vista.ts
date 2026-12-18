// Palm Vista's dressing script (make dress CITY=desert-palm-vista): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("desert-palm-vista");
D.write();
