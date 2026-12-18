// Pleasantville's dressing script (make dress CITY=mainstreet-pleasantville): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("mainstreet-pleasantville");
D.write();
