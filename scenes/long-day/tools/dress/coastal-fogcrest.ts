// Fogcrest's dressing script (make dress CITY=coastal-fogcrest): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("coastal-fogcrest");
D.write();
