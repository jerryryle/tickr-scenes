// Rainier Bay's dressing script (make dress CITY=port-rainier-bay): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("port-rainier-bay");
D.write();
