// Golden Hollow's dressing script (make dress CITY=coastal-golden-hollow): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("coastal-golden-hollow");
D.write();
