// Ironworks's dressing script (make dress CITY=brick-ironworks): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("brick-ironworks");
D.write();
